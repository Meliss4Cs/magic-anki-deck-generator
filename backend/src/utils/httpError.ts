/** Erro com status HTTP proprio; os demais continuam respondendo 500. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function deckNotFound() {
  return new HttpError(404, "Deck nao encontrado.");
}
