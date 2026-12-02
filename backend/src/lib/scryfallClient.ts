import { MIN_SIMILARITY, nameKey, nameSimilarity } from "../utils/cardNames.js";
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

/** Identificacao do aplicativo, exigida pelo Scryfall nas buscas e nas imagens. Sem dados pessoais. */
export const SCRYFALL_USER_AGENT = "magic-anki-deck-generator/0.1";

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

// Intervalo minimo entre chamadas, valendo tambem para buscas sem resultado.
const MIN_INTERVAL_MS = Number(process.env.SCRYFALL_INTERVAL_MS ?? 1000);
let queue: Promise<void> = Promise.resolve();
let lastCallAt = 0;

function waitTurn(): Promise<void> {
  queue = queue.then(async () => {
    const remaining = lastCallAt + MIN_INTERVAL_MS - Date.now();
    if (remaining > 0) await wait(remaining);
    lastCallAt = Date.now();
  });
  return queue;
}

async function request<T>(path: string, params: Record<string, string>, maxRetries: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const url = new URL(path, SCRYFALL_BASE_URL);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    await waitTurn();
    console.log("BUSCANDO NO SCRYFALL:", path, params);

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": SCRYFALL_USER_AGENT,
      },
    });

    if (response.status === 429) {
      const retryAfterSeconds = getRetryAfterSeconds(response);

      if (attempt >= maxRetries) {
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
      continue;
    }

    const data = (await response.json()) as T | ScryfallError;

    if (!response.ok || (data as ScryfallError).object === "error") {
      const error = data as ScryfallError;
      throw new ScryfallLookupError(error.details || "Falha na busca do Scryfall.", error.code || "lookup_failed", response.status);
    }

    return data as T;
  }
}

/** Todos os nomes que identificam a carta: completo, de cada face e nomes alternativos impressos. */
function scryfallNames(card: ScryfallCard) {
  return [card.name, card.flavor_name, card.printed_name, ...(card.card_faces || []).map((face) => face.name)].filter(
    (name): name is string => Boolean(name),
  );
}

/** Busca pelo nome exato. Devolve null quando o Scryfall nao tem carta com esse nome. */
export async function findCardByExactName(name: string): Promise<ScryfallCard | null> {
  try {
    const card = await request<ScryfallCard>("/cards/named", { exact: name }, MAX_RATE_LIMIT_RETRIES);
    return scryfallNames(card).some((candidate) => nameKey(candidate) === nameKey(name)) ? card : null;
  } catch (error) {
    if (error instanceof ScryfallLookupError && error.code === "not_found") return null;
    throw error;
  }
}

async function autocomplete(text: string) {
  return (await request<{ data: string[] }>("/cards/autocomplete", { q: text }, 0)).data;
}

/** Nomes parecidos, so para a pessoa escolher: nada daqui entra no deck sozinho. */
export async function suggestCards(name: string): Promise<Array<{ name: string; image?: string; typeLine?: string }>> {
  try {
    const card = await request<ScryfallCard>("/cards/named", { fuzzy: name }, 0);
    const images = card.image_uris || card.card_faces?.[0]?.image_uris;
    return [{ name: card.name, image: images?.small || images?.normal, typeLine: card.type_line }];
  } catch (error) {
    // "not_found" tambem cobre nome ambiguo: nesse caso a lista de nomes ajuda mais.
    if (!(error instanceof ScryfallLookupError) || error.code !== "not_found") return [];
  }

  try {
    const direct = await autocomplete(name);
    if (direct.length > 0) return direct.slice(0, 5).map((suggestion) => ({ name: suggestion }));

    // Erro de digitacao no meio do nome: procura pelo comeco e fica so com os parecidos.
    const start = name.trim().slice(0, 5);
    if (start.length < 3 || start === name.trim()) return [];
    return (await autocomplete(start))
      .map((suggestion) => ({ name: suggestion, score: nameSimilarity(suggestion, name) }))
      .filter((item) => item.score >= MIN_SIMILARITY)
      .sort((left, right) => right.score - left.score)
      .slice(0, 5)
      .map((item) => ({ name: item.name }));
  } catch {
    return [];
  }
}
