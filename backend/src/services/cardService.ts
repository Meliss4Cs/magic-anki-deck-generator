import type { Card, CardFace } from "@prisma/client";
import { findCardByExactName, ScryfallLookupError, suggestCards } from "../lib/scryfallClient.js";
import {
  findCardById,
  findCardSummaries,
  listCardNames,
  upsertCardFromScryfall,
} from "../repositories/cardRepository.js";
import { MIN_SIMILARITY, nameKey, nameSimilarity } from "../utils/cardNames.js";
import type { ParsedCardLine } from "../utils/parseCardList.js";

type CardWithFaces = Card & { faces: CardFace[] };
type NamedCard = Awaited<ReturnType<typeof listCardNames>>[number];

export type PreviewCard = {
  quantity: number;
  inputOrder: number;
  originalInputName: string;
  card: CardWithFaces;
  resolutionSource: "database" | "scryfall";
};

export type CardSuggestion = {
  name: string;
  image?: string;
  typeLine?: string;
  source: "database" | "scryfall";
};

export type PreviewError = {
  inputOrder: number;
  originalLine: string;
  name: string;
  message: string;
  code: string;
  suggestions?: CardSuggestion[];
};

type Resolution =
  | { kind: "found"; card: CardWithFaces; source: "database" | "scryfall" }
  | { kind: "missing"; code: "ambiguous" | "not_exact" | "not_found"; message: string; suggestions: CardSuggestion[] };

const MAX_SUGGESTIONS = 5;
// O verso desses formatos repete nomes de cartas de verdade, sem ser a carta.
const LAYOUTS_WITHOUT_FACE_MATCH = new Set(["art_series", "token", "double_faced_token", "emblem"]);

export function suggestionFromCard(card: CardWithFaces): CardSuggestion {
  return {
    name: card.name,
    image: card.imageSmall || card.faces[0]?.imageSmall || card.imageNormal || card.faces[0]?.imageNormal || undefined,
    typeLine: card.typeLine || undefined,
    source: "database",
  };
}

function sameCard(left: NamedCard, right: NamedCard) {
  return left.id === right.id || (left.oracleId !== null && left.oracleId === right.oracleId);
}

/** O nome completo vale mais que o nome de uma face. Impressoes da mesma carta contam como uma so. */
function exactMatches(index: NamedCard[], name: string) {
  const key = nameKey(name);
  const full = index.filter((card) => nameKey(card.name) === key);
  const matches =
    full.length > 0
      ? full
      : index.filter(
          (card) =>
            !LAYOUTS_WITHOUT_FACE_MATCH.has(card.layout || "") && card.faces.some((face) => nameKey(face.name) === key),
        );

  if (full.length > 1) {
    // Nomes que so diferem em pontuacao ou acento: vale o que foi escrito igual.
    const literal = full.filter((card) => card.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    const candidates = literal.length > 0 ? literal : full;
    if (new Set(candidates.map((card) => card.name.toLocaleLowerCase())).size === 1) return [candidates[0]];
    return candidates;
  }

  return matches.filter((card, position) => matches.findIndex((other) => sameCard(other, card)) === position);
}

async function localSuggestions(index: NamedCard[], name: string): Promise<CardSuggestion[]> {
  const ranked = index
    .map((card) => ({
      id: card.id,
      score: Math.max(nameSimilarity(card.name, name), ...card.faces.map((face) => nameSimilarity(face.name, name))),
    }))
    .filter((item) => item.score >= MIN_SIMILARITY)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3);

  const cards = await findCardSummaries(ranked.map((item) => item.id));
  return ranked.flatMap((item) => {
    const card = cards.find((candidate) => candidate.id === item.id);
    return card ? [suggestionFromCard(card)] : [];
  });
}

export function uniqueSuggestions(suggestions: CardSuggestion[]) {
  const unique = new Map<string, CardSuggestion>();
  for (const suggestion of suggestions) {
    const key = nameKey(suggestion.name);
    if (!unique.has(key)) unique.set(key, suggestion);
  }
  return [...unique.values()].slice(0, MAX_SUGGESTIONS);
}

async function resolveName(index: NamedCard[], name: string): Promise<Resolution> {
  const matches = exactMatches(index, name);

  if (matches.length === 1) {
    return { kind: "found", card: await findCardById(matches[0].id), source: "database" };
  }

  if (matches.length > 1) {
    const cards = await findCardSummaries(matches.map((match) => match.id));
    return {
      kind: "missing",
      code: "ambiguous",
      message: `"${name}" pode ser mais de uma carta. Escolha qual usar.`,
      suggestions: uniqueSuggestions(cards.map(suggestionFromCard)),
    };
  }

  const scryfallCard = await findCardByExactName(name);

  if (scryfallCard) {
    const card = await upsertCardFromScryfall(scryfallCard);
    if (!index.some((known) => known.id === card.id)) index.push(card);
    return { kind: "found", card, source: "scryfall" };
  }

  const local = await localSuggestions(index, name);
  const remote = (await suggestCards(name)).map((item) => ({ ...item, source: "scryfall" as const }));
  const suggestions = uniqueSuggestions([...local, ...remote]);

  return suggestions.length > 0
    ? {
        kind: "missing",
        code: "not_exact",
        message: `Nenhuma carta tem exatamente o nome "${name}". Escolha uma sugestao ou corrija a linha.`,
        suggestions,
      }
    : { kind: "missing", code: "not_found", message: `A carta "${name}" nao foi encontrada na Scryfall.`, suggestions };
}

export async function previewCards(lines: ParsedCardLine[]) {
  const cards: PreviewCard[] = [];
  const errors: PreviewError[] = [];
  const index = await listCardNames();
  const resolvedByName = new Map<string, Resolution>();

  for (const line of lines) {
    try {
      const name = line.name.trim();
      const cacheKey = name.toLocaleLowerCase();
      const resolution = resolvedByName.get(cacheKey) ?? (await resolveName(index, name));
      resolvedByName.set(cacheKey, resolution);

      if (resolution.kind === "found") {
        cards.push({
          quantity: line.quantity,
          inputOrder: line.inputOrder,
          originalInputName: line.name,
          card: resolution.card,
          resolutionSource: resolution.source,
        });
      } else {
        errors.push({
          inputOrder: line.inputOrder,
          originalLine: line.originalLine,
          name: line.name,
          message: resolution.message,
          code: resolution.code,
          suggestions: resolution.suggestions,
        });
      }
    } catch (error) {
      errors.push({
        inputOrder: line.inputOrder,
        originalLine: line.originalLine,
        name: line.name,
        message: error instanceof ScryfallLookupError ? error.message : `Erro ao buscar "${line.name}".`,
        code: error instanceof ScryfallLookupError ? error.code : "lookup_failed",
      });
    }
  }

  return { cards, errors };
}
