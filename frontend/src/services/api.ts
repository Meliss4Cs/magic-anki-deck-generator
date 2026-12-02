import type {
  CreateDeckResponse,
  Deck,
  DeckDetailsResponse,
  DeckPreviewResponse,
  GenerateResponse,
  UpdateDeckResponse,
} from "../types/api";

// No Mac o backend roda separado na 3333; publicado em um caminho (ex.: /magic/), a API fica em /magic/api.
const API_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.BASE_URL === "/" ? "http://localhost:3333/api" : `${import.meta.env.BASE_URL}api`);

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error("Nao foi possivel conectar ao backend.");
  }

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : undefined;

  if (!response.ok) {
    throw new Error(data?.message || "Nao foi possivel concluir a operacao.");
  }

  return data as T;
}

export function previewDeck(cardList: string) {
  return request<DeckPreviewResponse>("/decks/preview", {
    method: "POST",
    body: JSON.stringify({ cardList }),
  });
}

export function previewDeckUpdate(deckId: string, cardList: string) {
  return request<DeckPreviewResponse>(`/decks/${deckId}/preview`, {
    method: "POST",
    body: JSON.stringify({ cardList }),
  });
}

export function createDeck(input: { name: string; description?: string; cardList: string }) {
  return request<CreateDeckResponse>("/decks", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listDecks() {
  return request<Deck[]>("/decks");
}

export function getDeck(deckId: string) {
  return request<DeckDetailsResponse>(`/decks/${deckId}`);
}

export function updateDeck(deckId: string, input: { cardList: string }) {
  return request<UpdateDeckResponse>(`/decks/${deckId}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteDeck(deckId: string) {
  return request<Deck>(`/decks/${deckId}`, {
    method: "DELETE",
  });
}

export function editDeck(deckId: string, input: { name: string; description: string }) {
  return request<Deck>(`/decks/${deckId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function listTrash() {
  return request<Deck[]>("/decks/trash");
}

export function restoreDeck(deckId: string) {
  return request<Deck>(`/decks/${deckId}/restore`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function generateApkg(deckId: string) {
  return request<GenerateResponse>(`/decks/${deckId}/generate`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function absoluteDownloadUrl(downloadUrl: string) {
  return `${API_URL.replace(/\/api$/, "")}${downloadUrl}`;
}
