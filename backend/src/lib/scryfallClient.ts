import type { ScryfallCard, ScryfallError } from "../types/scryfall.js";

export class ScryfallLookupError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

const SCRYFALL_BASE_URL = "https://api.scryfall.com";
const DEFAULT_RETRY_AFTER_SECONDS = 60; // esta é a parte onde trata o erro 429 de transformar em erro de card nao encontrada
const MAX_RATE_LIMIT_RETRIES = 1;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryAfterSeconds(response: Response): number {
  const retryAfterHeader = response.headers.get("retry-after");

  if (!retryAfterHeader) {
    return DEFAULT_RETRY_AFTER_SECONDS;
  }

  const retryAfterAsNumber = Number(retryAfterHeader);

  if (!Number.isNaN(retryAfterAsNumber)) {
    return retryAfterAsNumber;
  }

  const retryAfterAsDate = new Date(retryAfterHeader).getTime();
  const now = Date.now();

  if (!Number.isNaN(retryAfterAsDate) && retryAfterAsDate > now) {
    return Math.ceil((retryAfterAsDate - now) / 1000);
  }

  return DEFAULT_RETRY_AFTER_SECONDS;
}

export async function findCardByName(name: string): Promise<ScryfallCard> {
  let attempt = 0;

  while (attempt <= MAX_RATE_LIMIT_RETRIES) {
    const url = new URL("/cards/named", SCRYFALL_BASE_URL);
    url.searchParams.set("fuzzy", name);

    console.log("BUSCANDO CARTA NO SCRYFALL:", name);

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "magic-anki-deck-generator/0.1",
      },
    });

    const data = (await response.json()) as ScryfallCard | ScryfallError;

    if (response.status === 429) {
      const retryAfterSeconds = getRetryAfterSeconds(response);

      if (attempt >= MAX_RATE_LIMIT_RETRIES) {
        throw new ScryfallLookupError(
          `Scryfall limitou as requisições. Aguarde ${retryAfterSeconds} segundos e tente novamente.`,
          "rate_limited",
          429, // uma mensagem de erro mais amigável para o usuário, sugerindo que ele aguarde e tente novamente, em vez de lançar um erro genérico de limite de taxa
        );
      }

      console.warn(
        `Scryfall rate limit atingido. Aguardando ${retryAfterSeconds} segundos antes de tentar novamente...`,
      );

      await wait(retryAfterSeconds * 1200);
      attempt++;

      continue;
    }

    if (!response.ok || "code" in data) {
      const error = data as ScryfallError;

      throw new ScryfallLookupError(
        error.details || `Carta "${name}" nao encontrada.`,
        error.code,
        response.status,
      );
    }

    return data as ScryfallCard;
  }

  throw new ScryfallLookupError(
    `Scryfall limitou as requisições. Tente novamente mais tarde.`,
    "rate_limited",
    429,
  );
}