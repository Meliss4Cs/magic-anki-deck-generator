import { prisma } from "../lib/prisma.js";

export async function upsertAnkiNote(input: {
  deckId: string;
  cardId: string;
  ankiGuid: string;
  frontCardName: string;
  frontArtHtml: string;
  backFullCardHtml: string;
  tags: string[];
}) {
  return prisma.ankiNote.upsert({
    where: {
      deckId_cardId: {
        deckId: input.deckId,
        cardId: input.cardId,
      },
    },
    update: {
      ankiGuid: input.ankiGuid,
      frontCardName: input.frontCardName,
      frontArtHtml: input.frontArtHtml,
      backFullCardHtml: input.backFullCardHtml,
      tags: input.tags,
    },
    create: input,
  });
}

export async function upsertMediaFile(input: {
  cardId: string;
  cardFaceId?: string;
  mediaKind: string;
  sourceUrl: string;
  filename: string;
  mimeType?: string;
  fileSizeBytes?: bigint;
  sha256?: string;
}) {
  return prisma.ankiMediaFile.upsert({
    where: { filename: input.filename },
    update: {
      sourceUrl: input.sourceUrl,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      sha256: input.sha256,
      downloadedAt: new Date(),
    },
    create: {
      ...input,
      downloadedAt: new Date(),
    },
  });
}

export async function nextDeckVersion(deckId: string) {
  const lastVersion = await prisma.deckVersion.findFirst({
    where: { deckId },
    orderBy: { versionNumber: "desc" },
  });

  return prisma.deckVersion.create({
    data: {
      deckId,
      versionNumber: (lastVersion?.versionNumber || 0) + 1,
      changeSummary: "Exportacao .apkg gerada",
    },
  });
}

export async function createExport(deckId: string, deckVersionId?: string) {
  return prisma.ankiExport.create({
    data: {
      deckId,
      deckVersionId,
      status: "pending",
    },
  });
}

export async function updateExport(
  exportId: string,
  data: {
    status: string;
    apkgFilename?: string;
    apkgFilePath?: string;
    errorMessage?: string;
    generatedAt?: Date;
  },
) {
  return prisma.ankiExport.update({
    where: { id: exportId },
    data,
  });
}

export async function findExport(exportId: string) {
  return prisma.ankiExport.findUnique({
    where: { id: exportId },
  });
}
