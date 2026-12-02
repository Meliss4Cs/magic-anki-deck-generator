export type CardFace = {
  id: string;
  faceIndex: number;
  name: string;
  manaCost?: string | null;
  typeLine?: string | null;
  oracleText?: string | null;
  colors?: string[] | null;
  imageArtCrop?: string;
  imageNormal?: string;
  imageLarge?: string;
};

export type Card = {
  id: string;
  scryfallId: string;
  name: string;
  typeLine?: string;
  manaCost?: string;
  /** Campos que a API ja devolvia e a tela passou a aproveitar. */
  cmc?: string | number | null;
  oracleText?: string | null;
  colors?: string[] | null;
  colorIdentity?: string[] | null;
  setCode?: string | null;
  collectorNumber?: string | null;
  imageArtCrop?: string;
  imageNormal?: string;
  imageLarge?: string;
  faces: CardFace[];
};

export type PreviewCard = {
  quantity: number;
  inputOrder: number;
  originalInputName: string;
  resolutionSource: "database" | "scryfall";
  card: Card;
};

export type PreviewError = {
  inputOrder: number;
  originalLine: string;
  name: string;
  message: string;
  code: string;
  suggestions?: CardSuggestion[];
};

export type CardSuggestion = {
  name: string;
  image?: string;
  typeLine?: string;
  source: "database" | "scryfall";
};

export type DeckPreviewResponse = {
  cards: PreviewCard[];
  errors: PreviewError[];
  summary?: {
    total: number;
    existingInDeck: number;
    existingInDatabase: number;
    newFromScryfall: number;
    invalid: number;
    removed: number;
  };
};

export type Deck = {
  id: string;
  name: string;
  description?: string | null;
  ankiDeckId: string;
  ankiModelId: string;
  createdAt?: string;
  updatedAt?: string;
};

export type CreateDeckResponse = {
  deck: Deck;
  preview: DeckPreviewResponse;
};

export type DeckDetailsResponse = {
  deck: Deck;
  cardList: string;
  preview: DeckPreviewResponse;
};

export type UpdateDeckResponse = {
  deck: Deck;
  preview: DeckPreviewResponse;
  changes: {
    kept: number;
    addedFromDatabase: number;
    addedFromScryfall: number;
    removed: Array<{
      cardId: string;
      name: string;
      quantity: number;
    }>;
  };
};

export type GenerateResponse = {
  export: {
    id: string;
    status: string;
    apkgFilename?: string;
  };
  downloadUrl: string;
};
