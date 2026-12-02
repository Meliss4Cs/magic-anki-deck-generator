import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Card, CardFace, Deck } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { SCRYFALL_USER_AGENT } from "../lib/scryfallClient.js";
import { findCardsByDeck } from "../repositories/cardRepository.js";
import {
  createExport,
  nextDeckVersion,
  updateExport,
  upsertAnkiNote,
  upsertMediaFile,
} from "../repositories/ankiRepository.js";
import { deckNotFound, HttpError } from "../utils/httpError.js";
import { sha256 } from "../utils/hash.js";
import { escapeHtml, imgTag } from "../utils/html.js";

type CardWithFaces = Card & { faces: CardFace[] };

type MediaPayloadItem = {
  filename: string;
  path: string;
};

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(moduleDir, "../..");
const mediaRoot = path.join(backendRoot, "tmp", "media");
const payloadRoot = path.join(backendRoot, "tmp");
const outputRoot = path.join(backendRoot, "anki-generator", "output");

function extensionFromUrl(url: string) {
  const parsed = new URL(url);
  const ext = path.extname(parsed.pathname);
  return ext || ".jpg";
}

function mediaFilename(cardId: string, kind: string, url: string, faceIndex?: number) {
  const facePart = faceIndex ? `-face-${faceIndex}` : "";
  return `${cardId}${facePart}-${kind}${extensionFromUrl(url)}`.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function hasExportableImage(card: CardWithFaces) {
  if (card.faces.length > 0) {
    return card.faces.every((face) => Boolean(face.imageLarge || face.imageNormal));
  }

  return Boolean(card.imageLarge || card.imageNormal);
}

async function fetchImage(cardName: string, url: string) {
  let response: Response;

  try {
    response = await fetch(url, { headers: { "User-Agent": SCRYFALL_USER_AGENT, Accept: "image/*" } });
  } catch {
    throw new Error(`Nao foi possivel baixar a imagem da carta "${cardName}": sem conexao com o Scryfall.`);
  }

  if (!response.ok) {
    throw new Error(`Nao foi possivel baixar a imagem da carta "${cardName}": ${await refusalReason(response)}.`);
  }

  try {
    return { buffer: Buffer.from(await response.arrayBuffer()), mimeType: response.headers.get("content-type") || undefined };
  } catch {
    throw new Error(`Nao foi possivel baixar a imagem da carta "${cardName}": a conexao caiu no meio do download.`);
  }
}

async function refusalReason(response: Response) {
  if (response.status === 404) return "a imagem nao existe mais no Scryfall (erro 404)";
  if (response.status === 429) return "o Scryfall limitou os downloads, tente mais tarde (erro 429)";
  if (response.status >= 500) return `o Scryfall falhou (erro ${response.status})`;

  // Nas demais recusas, o Scryfall explica o motivo em JSON.
  const details = await response
    .json()
    .then((body: { details?: unknown }) => (typeof body.details === "string" ? body.details.slice(0, 200).replace(/[\s.]+$/, "") : ""))
    .catch(() => "");
  return `o Scryfall recusou (erro ${response.status}${details ? `: ${details}` : ""})`;
}

async function downloadMedia(input: {
  cardName: string;
  cardId: string;
  cardFaceId?: string;
  mediaKind: string;
  sourceUrl: string;
  filename: string;
}) {
  await fs.mkdir(mediaRoot, { recursive: true });
  const filePath = path.join(mediaRoot, input.filename);

  try {
    await fs.access(filePath);
    return { filename: input.filename, path: filePath };
  } catch {
    // Continue and download the file.
  }

  const { buffer, mimeType } = await fetchImage(input.cardName, input.sourceUrl);
  await fs.writeFile(filePath, buffer);

  await upsertMediaFile({
    cardId: input.cardId,
    cardFaceId: input.cardFaceId,
    mediaKind: input.mediaKind,
    sourceUrl: input.sourceUrl,
    filename: input.filename,
    mimeType,
    fileSizeBytes: BigInt(buffer.byteLength),
    sha256: sha256(buffer),
  });

  return { filename: input.filename, path: filePath };
}

async function buildCardMedia(card: CardWithFaces): Promise<{
  frontCardName: string;
  frontArtHtml: string;
  backFullCardHtml: string;
  mediaFiles: MediaPayloadItem[];
}> {
  const mediaFiles: MediaPayloadItem[] = [];

  if (card.faces.length > 0) {
    const frontImages: string[] = [];
    const backImages: string[] = [];

    for (const face of card.faces) {
      if (face.imageArtCrop) {
        const filename = mediaFilename(card.id, "art-crop", face.imageArtCrop, face.faceIndex);
        const media = await downloadMedia({
          cardName: card.name,
          cardId: card.id,
          cardFaceId: face.id,
          mediaKind: "art_crop",
          sourceUrl: face.imageArtCrop,
          filename,
        });
        mediaFiles.push(media);
        frontImages.push(imgTag(filename, face.name));
      }

      const fullImage = face.imageLarge || face.imageNormal;
      if (fullImage) {
        const filename = mediaFilename(card.id, "full", fullImage, face.faceIndex);
        const media = await downloadMedia({
          cardName: card.name,
          cardId: card.id,
          cardFaceId: face.id,
          mediaKind: face.imageLarge ? "large" : "normal",
          sourceUrl: fullImage,
          filename,
        });
        mediaFiles.push(media);
        backImages.push(imgTag(filename, face.name));
      }
    }

    return {
      frontCardName: card.faces.map((face) => face.name).join(" // "),
      frontArtHtml: `<div class="multi-face">${frontImages.join("")}</div>`,
      backFullCardHtml: `<div class="multi-face">${backImages.join("")}</div>`,
      mediaFiles,
    };
  }

  const frontImages: string[] = [];
  const backImages: string[] = [];

  if (card.imageArtCrop) {
    const filename = mediaFilename(card.id, "art-crop", card.imageArtCrop);
    const media = await downloadMedia({
      cardName: card.name,
      cardId: card.id,
      mediaKind: "art_crop",
      sourceUrl: card.imageArtCrop,
      filename,
    });
    mediaFiles.push(media);
    frontImages.push(imgTag(filename, card.name));
  }

  const fullImage = card.imageLarge || card.imageNormal;
  if (fullImage) {
    const filename = mediaFilename(card.id, "full", fullImage);
    const media = await downloadMedia({
      cardName: card.name,
      cardId: card.id,
      mediaKind: card.imageLarge ? "large" : "normal",
      sourceUrl: fullImage,
      filename,
    });
    mediaFiles.push(media);
    backImages.push(imgTag(filename, card.name));
  }

  return {
    frontCardName: card.name,
    frontArtHtml: frontImages.join(""),
    backFullCardHtml: backImages.join(""),
    mediaFiles,
  };
}

function callPythonGenerator(payloadPath: string): Promise<{ filePath: string; filename: string }> {
  const pythonBin = process.env.PYTHON_BIN || "python3";
  const scriptPath = path.join(backendRoot, "anki-generator", "generate_apkg.py");

  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin, [scriptPath, payloadPath, "--output-dir", outputRoot], {
      cwd: backendRoot,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Gerador Python finalizou com codigo ${code}.`));
        return;
      }

      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        reject(new Error(`Resposta invalida do gerador Python: ${stdout}`));
      }
    });
  });
}

export function ankiGuid(deckId: string, scryfallId: string) {
  return `magic-anki:${deckId}:${scryfallId}`;
}

export async function generateApkg(deckId: string) {
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
  });

  if (!deck) {
    throw deckNotFound();
  }

  if (!deck.isActive) {
    throw new HttpError(409, "Deck na lixeira nao pode gerar arquivo .apkg. Restaure o deck antes.");
  }

  const deckCards = await findCardsByDeck(deckId);
  if (deckCards.length === 0) {
    throw new Error("Deck sem cartas para exportar.");
  }

  const cardsWithoutImages = deckCards
    .map((deckCard) => deckCard.card as CardWithFaces)
    .filter((card) => !hasExportableImage(card))
    .map((card) => card.name);

  if (cardsWithoutImages.length > 0) {
    throw new Error(`Deck possui cartas sem imagem suficiente para exportar: ${cardsWithoutImages.join(", ")}.`);
  }

  const deckVersion = await nextDeckVersion(deckId);
  const ankiExport = await createExport(deckId, deckVersion.id);
  await updateExport(ankiExport.id, { status: "processing" });

  try {
    const notes = [];
    const mediaFiles: MediaPayloadItem[] = [];

    for (const deckCard of deckCards) {
      const card = deckCard.card as CardWithFaces;
      const rendered = await buildCardMedia(card);
      const guid = ankiGuid(deck.id, card.scryfallId);

      await upsertAnkiNote({
        deckId: deck.id,
        cardId: card.id,
        ankiGuid: guid,
        frontCardName: rendered.frontCardName,
        frontArtHtml: rendered.frontArtHtml,
        backFullCardHtml: rendered.backFullCardHtml,
        tags: ["magic", "mtg"],
      });

      notes.push({
        guid,
        cardName: escapeHtml(rendered.frontCardName),
        frontArtHtml: rendered.frontArtHtml,
        backFullCardHtml: rendered.backFullCardHtml,
        tags: ["magic", "mtg"],
      });
      mediaFiles.push(...rendered.mediaFiles);
    }

    await fs.mkdir(payloadRoot, { recursive: true });
    const payloadPath = path.join(payloadRoot, `anki-payload-${deck.id}-${randomUUID()}.json`);
    const payload = {
      deck: {
        id: deck.id,
        name: deck.name,
        ankiDeckId: deck.ankiDeckId.toString(),
        ankiModelId: deck.ankiModelId.toString(),
      },
      notes,
      mediaFiles,
    };
    await fs.writeFile(payloadPath, JSON.stringify(payload, null, 2), "utf-8");

    const result = await callPythonGenerator(payloadPath);
    const completed = await updateExport(ankiExport.id, {
      status: "completed",
      apkgFilename: result.filename,
      apkgFilePath: result.filePath,
      generatedAt: new Date(),
    });

    return {
      export: completed,
      downloadUrl: `/api/exports/${completed.id}/download`,
    };
  } catch (error) {
    await updateExport(ankiExport.id, {
      status: "failed",
      errorMessage: error instanceof Error ? error.message : "Erro desconhecido ao gerar .apkg.",
    });
    throw error;
  }
}

export function toPublicDeck(deck: Deck) {
  return {
    ...deck,
    ankiDeckId: deck.ankiDeckId.toString(),
    ankiModelId: deck.ankiModelId.toString(),
  };
}
