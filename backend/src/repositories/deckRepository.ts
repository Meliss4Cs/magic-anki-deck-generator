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

export async function getDeckWithCards(deckId: string) {
  return prisma.deck.findUnique({
    where: { id: deckId },
    include: {
      deckCards: {
        orderBy: { inputOrder: "asc" },
        include: {
          card: {
            include: {
              faces: {
                orderBy: { faceIndex: "asc" },
              },
            },
          },
        },
      },
    },
  });
}

export async function deactivateDeck(deckId: string) {
  return prisma.deck.update({
    where: { id: deckId },
    data: { isActive: false },
  });
}

export async function deleteDeckRecord(deckId: string) {
  return prisma.$transaction(async (tx) => {
    const deck = await tx.deck.findUnique({
      where: { id: deckId },
    });

    if (!deck || !deck.isActive) {
      throw new Error("Deck nao encontrado.");
    }

    await tx.deckCard.deleteMany({
      where: { deckId },
    });

    return tx.deck.delete({
      where: { id: deckId },
    });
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

export async function replaceDeckCards(
  deckId: string,
  cards: Array<{
    cardId: string;
    quantity: number;
    inputOrder: number;
    originalInputName: string;
  }>,
) {
  return prisma.$transaction(async (tx) => {
    const requestedCardIds = cards.map((card) => card.cardId);
    const removedDeckCards = await tx.deckCard.findMany({
      where: {
        deckId,
        boardSection: "mainboard",
        cardId: {
          notIn: requestedCardIds,
        },
      },
      select: {
        cardId: true,
      },
    });
    const removedCardIds = removedDeckCards.map((deckCard) => deckCard.cardId);

    if (removedCardIds.length > 0) {
      await tx.ankiNote.deleteMany({
        where: {
          deckId,
          cardId: {
            in: removedCardIds,
          },
        },
      });
    }

    await tx.deckCard.deleteMany({
      where: {
        deckId,
        boardSection: "mainboard",
        cardId: {
          notIn: requestedCardIds,
        },
      },
    });

    for (const card of cards) {
      await tx.deckCard.upsert({
        where: {
          deckId_cardId_boardSection: {
            deckId,
            cardId: card.cardId,
            boardSection: "mainboard",
          },
        },
        update: {
          quantity: card.quantity,
          inputOrder: card.inputOrder,
          originalInputName: card.originalInputName,
        },
        create: {
          deckId,
          cardId: card.cardId,
          quantity: card.quantity,
          inputOrder: card.inputOrder,
          originalInputName: card.originalInputName,
        },
      });
    }

    return tx.deck.findUniqueOrThrow({
      where: { id: deckId },
    });
  });
}
