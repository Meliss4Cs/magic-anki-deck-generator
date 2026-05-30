export type CardFace = {
  id: string;
  faceIndex: number;
  name: string;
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
};

export type DeckPreviewResponse = {
  cards: PreviewCard[];
  errors: PreviewError[];
};

export type Deck = {
  id: string;
  name: string;
  description?: string;
  ankiDeckId: string;
  ankiModelId: string;
};

export type CreateDeckResponse = {
  deck: Deck;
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
