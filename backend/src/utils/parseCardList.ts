export type ParsedCardLine = {
  quantity: number;
  name: string;
  originalLine: string;
  inputOrder: number;
};

export function parseCardList(rawList: string): ParsedCardLine[] {
  return rawList
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const match = line.match(/^(\d+)\s+(.+)$/);

      if (!match) {
        return {
          quantity: 1,
          name: line,
          originalLine: line,
          inputOrder: index + 1,
        };
      }

      return {
        quantity: Number.parseInt(match[1], 10),
        name: match[2].trim(),
        originalLine: line,
        inputOrder: index + 1,
      };
    });
}
