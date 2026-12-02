/** Leitura local da lista, com as mesmas regras do servidor: "4 Nome" ou so "Nome" (quantidade 1). */
export type ListLine = { index: number; text: string; name: string; quantity: number };

export function splitLines(text: string) {
  return text.split(/\r?\n/);
}

export function parseLine(raw: string, index: number): ListLine | null {
  const text = raw.trim();
  if (!text) return null;
  const match = text.match(/^(\d+)\s+(.+)$/);
  return match
    ? { index, text, name: match[2].trim(), quantity: Number.parseInt(match[1], 10) }
    : { index, text, name: text, quantity: 1 };
}

export function parseList(text: string) {
  return splitLines(text)
    .map(parseLine)
    .filter((line): line is ListLine => line !== null);
}

export function nameKey(name: string) {
  return name.trim().toLocaleLowerCase();
}

export function repeatedNames(lines: ListLine[]) {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const line of lines) {
    const key = nameKey(line.name);
    if (seen.has(key)) repeated.add(key);
    seen.add(key);
  }
  return repeated;
}

const HEADINGS =
  /^(deck|main ?deck|mainboard|main|sideboard|commander|companion|maybeboard|comandante|reserva|lands?|creatures?|instants?|sorcer(y|ies)|artifacts?|enchantments?|planeswalkers?|terrenos|criaturas)\s*(\(\d+\))?:?$/i;

/** Arruma listas copiadas de outros sites. Nao inventa nome: so tira enfeites e soma repetidas. */
export function organizeList(text: string) {
  const items = new Map<string, { name: string; quantity: number }>();

  for (const raw of splitLines(text)) {
    let line = raw.trim().replace(/^[-*•]\s+/, "").replace(/^SB:\s*/i, "");
    if (!line || line.startsWith("//") || line.startsWith("#") || HEADINGS.test(line)) continue;

    line = line
      .replace(/\s+\*[A-Z]+\*.*$/i, "")
      .replace(/\s+#.*$/, "")
      .replace(/\s+\([a-z0-9]{2,6}\)(\s+[\w★-]+)?$/i, "")
      .replace(/\s+\[[a-z0-9 ,{}-]+\]$/i, "")
      .trim();

    const match = line.match(/^(\d+)\s*x?\s+(.+)$/i);
    const name = (match ? match[2] : line).trim();
    const quantity = match ? Number.parseInt(match[1], 10) : 1;
    if (!name) continue;

    const current = items.get(nameKey(name));
    if (current) current.quantity += quantity;
    else items.set(nameKey(name), { name, quantity });
  }

  return [...items.values()].map((item) => `${item.quantity} ${item.name}`).join("\n");
}
