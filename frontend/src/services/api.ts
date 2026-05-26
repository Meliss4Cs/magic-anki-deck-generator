import type { CreateDeckResponse, DeckPreviewResponse, GenerateResponse } from "../types/api";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    ...options,
  });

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

export function createDeck(input: { name: string; description?: string; cardList: string }) {
  return request<CreateDeckResponse>("/decks", {
    method: "POST",
    body: JSON.stringify(input),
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
