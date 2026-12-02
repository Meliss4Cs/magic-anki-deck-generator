const LETTERS: Record<string, string> = { "æ": "ae", "œ": "oe", "ø": "o", "ß": "ss", "ð": "d", "þ": "th", "ł": "l" };

/**
 * Chave de comparacao de nomes: ignora maiusculas, acentos, espacos e pontuacao.
 * Nomes formados so por pontuacao usam o proprio texto.
 */
export function nameKey(name: string) {
  const base = name.trim().toLowerCase();
  const key = base
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[æœøßðþł]/g, (letter) => LETTERS[letter])
    .replace(/[^\p{L}\p{N}]/gu, "");

  return key || base;
}

/** A partir daqui um nome e parecido o bastante para virar sugestao. */
export const MIN_SIMILARITY = 0.55;

/** Semelhanca de 0 a 1 pelos pares de letras em comum (coeficiente de Dice). */
export function nameSimilarity(left: string, right: string) {
  const a = nameKey(left);
  const b = nameKey(right);

  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const pairs = new Map<string, number>();
  for (let index = 0; index < a.length - 1; index++) {
    const pair = a.slice(index, index + 2);
    pairs.set(pair, (pairs.get(pair) || 0) + 1);
  }

  let common = 0;
  for (let index = 0; index < b.length - 1; index++) {
    const pair = b.slice(index, index + 2);
    const available = pairs.get(pair) || 0;
    if (available > 0) {
      pairs.set(pair, available - 1);
      common++;
    }
  }

  return (2 * common) / (a.length + b.length - 2);
}
