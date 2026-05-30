import type { Card, CardFace, Deck } from "@prisma/client";
import {
  createDeckCard,
  createDeckRecord,
  deactivateDeck,
  getDeck,
  getDeckWithCards,
  listDecks,
  replaceDeckCards,
} from "../repositories/deckRepository.js";
import { getOrCreateDefaultUser } from "../repositories/userRepository.js";
import { parseCardList } from "../utils/parseCardList.js";
import { stablePositiveInt } from "../utils/hash.js";
import { previewCards, type PreviewCard, type PreviewError } from "./cardService.js";

export type DeckPreview = {
  cards: PreviewCard[];
  errors: PreviewError[];
};

export type DeckUpdateChanges = {
  kept: number;
  addedFromDatabase: number;
  addedFromScryfall: number;
  removed: Array<{
    cardId: string;
    name: string;
    quantity: number;
  }>;
};

export async function previewDeck(cardList: string): Promise<DeckPreview> {
  const parsed = parseCardList(cardList);
  return previewCards(parsed);
}

export async function createDeck(input: {
  name: string;
  description?: string;
  cardList: string;
}): Promise<{ deck: Deck; preview: { cards: PreviewCard[]; errors: PreviewError[] } }> {
  const user = await getOrCreateDefaultUser();
  const preview = await previewDeck(input.cardList);

  if (preview.cards.length === 0) {
    throw new Error("Nenhuma carta valida foi encontrada para criar o deck.");
  }

  const ankiDeckId = stablePositiveInt(`deck:${user.email}:${input.name}:${Date.now()}`, 10);
  const ankiModelId = stablePositiveInt("magic-anki:default-model:v1", 10);

  const deck = await createDeckRecord({
    userId: user.id,
    name: input.name,
    description: input.description,
    ankiDeckId,
    ankiModelId,
  });

  for (const item of preview.cards) {
    await createDeckCard({
      deckId: deck.id,
      cardId: item.card.id,
      quantity: item.quantity,
      inputOrder: item.inputOrder,
      originalInputName: item.originalInputName,
    });
  }

  return { deck, preview };
}

function consolidatePreviewCards(cards: PreviewCard[]) {
  const consolidated = new Map<
    string,
    {
      cardId: string;
      quantity: number;
      inputOrder: number;
      originalInputName: string;
    }
  >();

  for (const item of cards) {
    const current = consolidated.get(item.card.id);

    if (!current) {
      consolidated.set(item.card.id, {
        cardId: item.card.id,
        quantity: item.quantity,
        inputOrder: item.inputOrder,
        originalInputName: item.originalInputName,
      });
      continue;
    }

    current.quantity += item.quantity;
    current.inputOrder = Math.min(current.inputOrder, item.inputOrder);
  }

  return [...consolidated.values()].sort((left, right) => left.inputOrder - right.inputOrder);
}

export async function updateDeck(input: {
  deckId: string;
  cardList: string;
}): Promise<{ deck: Deck; preview: DeckPreview; changes: DeckUpdateChanges }> {
  const existingDeck = await getDeckWithCards(input.deckId);

  if (!existingDeck || !existingDeck.isActive) {
    throw new Error("Deck nao encontrado.");
  }

  const preview = await previewDeck(input.cardList);

  if (preview.cards.length === 0) {
    throw new Error("Nenhuma carta valida foi encontrada para atualizar o deck.");
  }

  const previousCardsById = new Map(
    existingDeck.deckCards.map((deckCard) => [
      deckCard.cardId,
      {
        name: deckCard.card.name,
        quantity: deckCard.quantity,
      },
    ]),
  );
  const nextCards = consolidatePreviewCards(preview.cards);
  const nextCardIds = new Set(nextCards.map((card) => card.cardId));
  const sourcesByCardId = new Map(preview.cards.map((item) => [item.card.id, item.resolutionSource]));

  const kept = nextCards.filter((card) => previousCardsById.has(card.cardId)).length;
  const addedFromDatabase = nextCards.filter(
    (card) => !previousCardsById.has(card.cardId) && sourcesByCardId.get(card.cardId) === "database",
  ).length;
  const addedFromScryfall = nextCards.filter(
    (card) => !previousCardsById.has(card.cardId) && sourcesByCardId.get(card.cardId) === "scryfall",
  ).length;
  const removed = [...previousCardsById.entries()]
    .filter(([cardId]) => !nextCardIds.has(cardId))
    .map(([cardId, card]) => ({
      cardId,
      name: card.name,
      quantity: card.quantity,
    }));

  const deck = await replaceDeckCards(existingDeck.id, nextCards);

  return {
    deck,
    preview,
    changes: {
      kept,
      addedFromDatabase,
      addedFromScryfall,
      removed,
    },
  };
}

export async function findDeck(deckId: string) {
  return getDeck(deckId);
}

export async function allDecks() {
  return listDecks();
}

export async function archiveDeck(deckId: string) {
  return deactivateDeck(deckId);
}
