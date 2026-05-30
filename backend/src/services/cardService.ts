import type { Card, CardFace } from "@prisma/client";
import { findCardByName, ScryfallLookupError } from "../lib/scryfallClient.js";
import {
  findCardByNameInDatabase,
  upsertCardFromScryfall,
} from "../repositories/cardRepository.js";
import type { ParsedCardLine } from "../utils/parseCardList.js";

export type PreviewCard = {
  quantity: number;
  inputOrder: number;
  originalInputName: string;
  card: Card & { faces: CardFace[] };
  resolutionSource: "database" | "scryfall";
};

export type PreviewError = {
  inputOrder: number;
  originalLine: string;
  name: string;
  message: string;
  code: string;
};

const SCRYFALL_DELAY_MS = 1000;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resolveCardLine(line: ParsedCardLine): Promise<PreviewCard> {
  const normalizedName = line.name.trim();

  const existingCard = await findCardByNameInDatabase(normalizedName);

  if (existingCard) {
    return {
      quantity: line.quantity,
      inputOrder: line.inputOrder,
      originalInputName: line.name,
      card: existingCard,
      resolutionSource: "database",
    };
  }

  const scryfallCard = await findCardByName(normalizedName);
  const card = await upsertCardFromScryfall(scryfallCard);

  return {
    quantity: line.quantity,
    inputOrder: line.inputOrder,
    originalInputName: line.name,
    card,
    resolutionSource: "scryfall",
  };
}

export async function previewCards(lines: ParsedCardLine[]) {
  const cards: PreviewCard[] = [];
  const errors: PreviewError[] = [];
  const resolvedByName = new Map<string, PreviewCard>();

  for (const line of lines) {
    try {
      const normalizedName = line.name.trim().toLocaleLowerCase();
      const cached = resolvedByName.get(normalizedName);
      const card = cached
        ? {
            ...cached,
            quantity: line.quantity,
            inputOrder: line.inputOrder,
            originalInputName: line.name,
          }
        : await resolveCardLine(line);

      if (!cached) {
        resolvedByName.set(normalizedName, card);
      }

      cards.push(card);

      if (!cached && card.resolutionSource === "scryfall") {
        await wait(SCRYFALL_DELAY_MS);
      }
    } catch (error) {
      if (error instanceof ScryfallLookupError) {
        errors.push({
          inputOrder: line.inputOrder,
          originalLine: line.originalLine,
          name: line.name,
          message:
            error.code === "not_found"
              ? `A carta "${line.name}" nao foi encontrada na Scryfall.`
              : error.message,
          code: error.code,
        });
      } else {
        errors.push({
          inputOrder: line.inputOrder,
          originalLine: line.originalLine,
          name: line.name,
          message: `Erro ao buscar "${line.name}".`,
          code: "lookup_failed",
        });
      }
    }
  }

  return { cards, errors };
}
