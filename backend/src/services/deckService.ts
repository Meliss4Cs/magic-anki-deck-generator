import type { Card, CardFace, Deck } from "@prisma/client";
import {
  createDeckCard,
  createDeckRecord,
  getDeck,
  getDeckWithCards,
  listDecks,
  listTrashedDecks,
  replaceDeckCards,
  setDeckActive,
  updateDeckDetails,
} from "../repositories/deckRepository.js";
import { getOrCreateDefaultUser } from "../repositories/userRepository.js";
import { parseCardList } from "../utils/parseCardList.js";
import { stablePositiveInt } from "../utils/hash.js";
import { deckNotFound, HttpError } from "../utils/httpError.js";
import { previewCards, suggestionFromCard, uniqueSuggestions, type PreviewCard, type PreviewError } from "./cardService.js";

export type DeckPreview = {
  cards: PreviewCard[];
  errors: PreviewError[];
  summary?: DeckValidationSummary;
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

export type DeckValidationSummary = {
  total: number;
  existingInDeck: number;
  existingInDatabase: number;
  newFromScryfall: number;
  invalid: number;
  removed: number;
};

export type DeckDetails = {
  deck: Deck;
  cardList: string;
  preview: DeckPreview;
};

export async function previewDeck(cardList: string): Promise<DeckPreview> {
  const parsed = parseCardList(cardList);
  const preview = await previewCards(parsed);

  return {
    ...preview,
    summary: {
      total: preview.cards.length + preview.errors.length,
      existingInDeck: 0,
      existingInDatabase: preview.cards.filter((item) => item.resolutionSource === "database").length,
      newFromScryfall: preview.cards.filter((item) => item.resolutionSource === "scryfall").length,
      invalid: preview.errors.length,
      removed: 0,
    },
  };
}

function previewFromDeck(deck: NonNullable<Awaited<ReturnType<typeof getDeckWithCards>>>): DeckPreview {
  return {
    cards: deck.deckCards.map((deckCard) => ({
      quantity: deckCard.quantity,
      inputOrder: deckCard.inputOrder ?? 0,
      originalInputName: deckCard.originalInputName || deckCard.card.name,
      card: deckCard.card as Card & { faces: CardFace[] },
      resolutionSource: "database" as const,
    })),
    errors: [],
    summary: {
      total: deck.deckCards.length,
      existingInDeck: deck.deckCards.length,
      existingInDatabase: 0,
      newFromScryfall: 0,
      invalid: 0,
      removed: 0,
    },
  };
}

function cardListFromDeck(deck: NonNullable<Awaited<ReturnType<typeof getDeckWithCards>>>) {
  return deck.deckCards
    .map((deckCard) => `${deckCard.quantity} ${deckCard.originalInputName || deckCard.card.name}`)
    .join("\n");
}

function validationSummaryForDeck(
  preview: DeckPreview,
  existingDeck: NonNullable<Awaited<ReturnType<typeof getDeckWithCards>>>,
): DeckValidationSummary {
  const previousCardIds = new Set(existingDeck.deckCards.map((deckCard) => deckCard.cardId));
  const nextCardIds = new Set(preview.cards.map((item) => item.card.id));

  return {
    total: preview.cards.length + preview.errors.length,
    existingInDeck: preview.cards.filter((item) => previousCardIds.has(item.card.id)).length,
    existingInDatabase: preview.cards.filter(
      (item) => !previousCardIds.has(item.card.id) && item.resolutionSource === "database",
    ).length,
    newFromScryfall: preview.cards.filter((item) => item.resolutionSource === "scryfall").length,
    invalid: preview.errors.length,
    removed: existingDeck.deckCards.filter((deckCard) => !nextCardIds.has(deckCard.cardId)).length,
  };
}

export async function previewDeckUpdate(input: { deckId: string; cardList: string }): Promise<DeckPreview> {
  const existingDeck = await getDeckWithCards(input.deckId);

  if (!existingDeck || !existingDeck.isActive) {
    throw deckNotFound();
  }

  const preview = await previewDeck(input.cardList);

  // Linha que ja existia no deck com um nome aproximado: a carta vinculada vem como primeira sugestao.
  const linkedCards = new Map(
    existingDeck.deckCards
      .filter((deckCard) => deckCard.originalInputName)
      .map((deckCard) => [deckCard.originalInputName!.trim().toLocaleLowerCase(), deckCard.card]),
  );
  for (const error of preview.errors) {
    const linked = linkedCards.get(error.name.trim().toLocaleLowerCase());
    if (linked && error.suggestions) {
      error.suggestions = uniqueSuggestions([suggestionFromCard(linked), ...error.suggestions]);
      if (error.code === "not_found") {
        error.code = "not_exact";
        error.message = `Nenhuma carta tem exatamente o nome "${error.name}". Escolha uma sugestao ou corrija a linha.`;
      }
    }
  }

  return {
    ...preview,
    summary: validationSummaryForDeck(preview, existingDeck),
  };
}

export async function createDeck(input: {
  name: string;
  description?: string;
  cardList: string;
}): Promise<{ deck: Deck; preview: DeckPreview }> {
  const user = await getOrCreateDefaultUser();
  const preview = await previewDeck(input.cardList);

  if (preview.cards.length === 0) {
    throw new Error("Nenhuma carta valida foi encontrada para criar o deck.");
  }

  if (preview.errors.length > 0) {
    throw new Error("Corrija as cartas invalidas antes de confirmar o deck.");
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
    throw deckNotFound();
  }

  const preview = await previewDeck(input.cardList);

  if (preview.cards.length === 0) {
    throw new Error("Nenhuma carta valida foi encontrada para atualizar o deck.");
  }

  if (preview.errors.length > 0) {
    throw new Error("Corrija as cartas invalidas antes de salvar o deck.");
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

export async function findDeckDetails(deckId: string): Promise<DeckDetails | null> {
  const deck = await getDeckWithCards(deckId);

  if (!deck || !deck.isActive) {
    return null;
  }

  return {
    deck,
    cardList: cardListFromDeck(deck),
    preview: previewFromDeck(deck),
  };
}

export async function allDecks() {
  return listDecks();
}

export async function trashedDecks() {
  return listTrashedDecks();
}

export async function moveDeckToTrash(deckId: string) {
  const deck = await setDeckActive(deckId, false);
  if (!deck) throw deckNotFound();
  return deck;
}

export async function restoreDeck(deckId: string) {
  const deck = await setDeckActive(deckId, true);
  if (!deck) throw new HttpError(404, "Deck nao encontrado na lixeira.");
  return deck;
}

export async function editDeck(deckId: string, input: { name: string; description?: string }) {
  const deck = await updateDeckDetails(deckId, {
    name: input.name,
    description: input.description === undefined ? undefined : input.description || null,
  });
  if (!deck) throw deckNotFound();
  return deck;
}
