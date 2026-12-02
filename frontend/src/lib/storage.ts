/** Preferencias e rascunho guardados so neste navegador. Nunca derrubam a tela se o armazenamento falhar. */
const DRAFT_KEY = "magic-anki:rascunho";
const THEME_KEY = "magic-anki:tema";

export type Draft = { deckName: string; description: string; cardList: string };
export type Theme = "claro" | "escuro";

export const EMPTY_DRAFT: Draft = { deckName: "", description: "", cardList: "" };

export function readValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeValue(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento disponivel: segue sem lembrar.
  }
}

export function readDraft(): Draft {
  try {
    const raw = JSON.parse(readValue(DRAFT_KEY) || "{}") as Partial<Draft>;
    const text = (value: unknown) => (typeof value === "string" ? value : "");
    return { deckName: text(raw.deckName), description: text(raw.description), cardList: text(raw.cardList) };
  } catch {
    return EMPTY_DRAFT;
  }
}

export function writeDraft(draft: Draft) {
  const empty = !draft.deckName && !draft.description && !draft.cardList;
  writeValue(DRAFT_KEY, empty ? null : JSON.stringify(draft));
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.tema = theme;
  writeValue(THEME_KEY, theme);
}
