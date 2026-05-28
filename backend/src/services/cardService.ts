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
    console.log("CARTA ENCONTRADA NO BANCO:", existingCard.name);

    return {
      quantity: line.quantity,
      inputOrder: line.inputOrder,
      originalInputName: line.name,
      card: existingCard,
    };
  }

  const scryfallCard = await findCardByName(normalizedName);
  const card = await upsertCardFromScryfall(scryfallCard);

  return {
    quantity: line.quantity,
    inputOrder: line.inputOrder,
    originalInputName: line.name,
    card,
  };
}

export async function previewCards(lines: ParsedCardLine[]) {
  const cards: PreviewCard[] = [];
  const errors: PreviewError[] = [];

  for (const line of lines) {
    try {
      const card = await resolveCardLine(line);
      cards.push(card);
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

    await wait(SCRYFALL_DELAY_MS);
  }

  return { cards, errors };
}