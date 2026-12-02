import type { Card, PreviewCard } from "../types/api";

export const COLORS = ["W", "U", "B", "R", "G"] as const;
export type ColorCode = (typeof COLORS)[number] | "C";

export const COLOR_NAMES: Record<ColorCode, string> = {
  W: "Branco",
  U: "Azul",
  B: "Preto",
  R: "Vermelho",
  G: "Verde",
  C: "Incolor",
};

const TYPES: Array<[string, string]> = [
  ["Land", "Terreno"],
  ["Creature", "Criatura"],
  ["Planeswalker", "Planeswalker"],
  ["Battle", "Batalha"],
  ["Instant", "Mágica instantânea"],
  ["Sorcery", "Feitiço"],
  ["Artifact", "Artefato"],
  ["Enchantment", "Encantamento"],
];

export function firstImage(card: Card) {
  return (
    card.imageNormal ||
    card.faces[0]?.imageNormal ||
    card.imageLarge ||
    card.faces[0]?.imageLarge ||
    card.imageArtCrop ||
    card.faces[0]?.imageArtCrop
  );
}

export type CardSide = { name: string; image?: string; large?: string; manaCost: string; typeLine: string; oracleText: string };

/** Lados com imagem propria (carta dupla-face) viram lados separados; as demais tem um lado so. */
export function cardSides(card: Card): CardSide[] {
  const faces = card.faces.filter((face) => face.imageNormal || face.imageLarge);

  if (faces.length > 1) {
    return faces.map((face) => ({
      name: face.name,
      image: face.imageNormal || face.imageLarge,
      large: face.imageLarge || face.imageNormal,
      manaCost: face.manaCost || "",
      typeLine: face.typeLine || "",
      oracleText: face.oracleText || "",
    }));
  }

  return [
    {
      name: card.name,
      image: firstImage(card),
      large: card.imageLarge || card.faces[0]?.imageLarge || firstImage(card),
      manaCost: card.manaCost || card.faces.map((face) => face.manaCost).filter(Boolean).join(" // "),
      typeLine: card.typeLine || "",
      oracleText: card.oracleText || card.faces.map((face) => face.oracleText).filter(Boolean).join("\n\n"),
    },
  ];
}

export function cardColors(card: Card): ColorCode[] {
  const raw = card.colors?.length ? card.colors : card.faces.flatMap((face) => face.colors || []);
  const found = COLORS.filter((color) => raw.includes(color));
  return found.length ? found : ["C"];
}

export function cardType(card: Card) {
  const line = (card.typeLine || card.faces[0]?.typeLine || "").split("//")[0];
  return TYPES.find(([key]) => line.includes(key))?.[1] || "Outros";
}

export function manaValue(card: Card) {
  const value = Number(card.cmc ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** A busca do Scryfall e aproximada: avisa quando a carta encontrada tem nome diferente do digitado. */
export function hasDifferentName(item: PreviewCard) {
  const typed = normalizeName(item.originalInputName);
  const names = [item.card.name, ...item.card.name.split("//"), ...item.card.faces.map((face) => face.name)];
  return Boolean(typed) && !names.some((name) => normalizeName(name) === typed);
}

export type DeckStats = {
  total: number;
  unique: number;
  lands: number;
  average: number | null;
  curve: number[];
  colors: Array<{ color: ColorCode; count: number }>;
  types: Array<{ type: string; count: number }>;
};

export function deckStats(cards: PreviewCard[]): DeckStats {
  const curve = Array.from({ length: 8 }, () => 0);
  const colors = new Map<ColorCode, number>();
  const types = new Map<string, number>();
  let total = 0;
  let lands = 0;
  let sum = 0;

  for (const { card, quantity } of cards) {
    const type = cardType(card);
    total += quantity;
    types.set(type, (types.get(type) || 0) + quantity);

    if (type === "Terreno") {
      lands += quantity;
      continue;
    }

    const value = manaValue(card);
    sum += value * quantity;
    curve[Math.min(7, Math.floor(value))] += quantity;
    for (const color of cardColors(card)) colors.set(color, (colors.get(color) || 0) + quantity);
  }

  const spells = total - lands;

  return {
    total,
    unique: new Set(cards.map((item) => item.card.id)).size,
    lands,
    average: spells > 0 ? sum / spells : null,
    curve,
    colors: ([...COLORS, "C"] as ColorCode[]).filter((color) => colors.has(color)).map((color) => ({ color, count: colors.get(color)! })),
    types: [...types].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
  };
}
