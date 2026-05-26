import { prisma } from "../lib/prisma.js";

export async function createDeckRecord(input: {
  userId: string;
  name: string;
  description?: string;
  ankiDeckId: bigint;
  ankiModelId: bigint;
}) {
  return prisma.deck.create({
    data: input,
  });
}

export async function listDecks() {
  return prisma.deck.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getDeck(deckId: string) {
  return prisma.deck.findUnique({
    where: { id: deckId },
  });
}

export async function deactivateDeck(deckId: string) {
  return prisma.deck.update({
    where: { id: deckId },
    data: { isActive: false },
  });
}

export async function createDeckCard(input: {
  deckId: string;
  cardId: string;
  quantity: number;
  inputOrder: number;
  originalInputName: string;
}) {
  return prisma.deckCard.upsert({
    where: {
      deckId_cardId_boardSection: {
        deckId: input.deckId,
        cardId: input.cardId,
        boardSection: "mainboard",
      },
    },
    update: {
      quantity: { increment: input.quantity },
    },
    create: {
      deckId: input.deckId,
      cardId: input.cardId,
      quantity: input.quantity,
      inputOrder: input.inputOrder,
      originalInputName: input.originalInputName,
    },
  });
}
