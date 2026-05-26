import type { Card, CardFace, Deck } from "@prisma/client";
import { createDeckCard, createDeckRecord, deactivateDeck, getDeck, listDecks } from "../repositories/deckRepository.js";
import { getOrCreateDefaultUser } from "../repositories/userRepository.js";
import { parseCardList } from "../utils/parseCardList.js";
import { stablePositiveInt } from "../utils/hash.js";
import { previewCards, type PreviewCard, type PreviewError } from "./cardService.js";

export type DeckPreview = {
  cards: Array<{
    quantity: number;
    inputOrder: number;
    originalInputName: string;
    card: Card & { faces: CardFace[] };
  }>;
  errors: PreviewError[];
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

export async function findDeck(deckId: string) {
  return getDeck(deckId);
}

export async function allDecks() {
  return listDecks();
}

export async function archiveDeck(deckId: string) {
  return deactivateDeck(deckId);
}
