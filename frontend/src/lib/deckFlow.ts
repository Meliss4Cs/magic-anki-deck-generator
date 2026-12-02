import { z } from "zod";
import type { Deck, DeckPreviewResponse, UpdateDeckResponse } from "../types/api";
import { EMPTY_DRAFT, readDraft } from "./storage";

export const deckFormSchema = z.object({
  deckName: z.string().trim().min(1, "Informe um nome para o deck antes de continuar."),
  description: z.string().trim().optional(),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de buscar."),
});

export const deckDetailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe um nome para o deck antes de continuar.")
    .max(180, "O nome do deck pode ter até 180 caracteres."),
  description: z.string().trim(),
});

export const deckUpdateSchema = z.object({
  selectedDeckId: z.string().trim().min(1, "Selecione um deck salvo antes de continuar."),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de buscar."),
});

export type Mode = "create" | "update";
export type LoadingAction = "preview" | "create" | "save" | "generate" | "delete" | "decks" | "details" | "edit" | "restore" | null;
export type Notice = { kind: "info" | "success" | "error"; text: string; restoreDeckId?: string; keep?: boolean };

export type DeckFlowState = {
  mode: Mode;
  deckName: string;
  description: string;
  cardList: string;
  originalListText: string;
  validatedListText: string;
  decks: Deck[];
  selectedDeckId: string;
  preview: DeckPreviewResponse | null;
  /** Composicao salva do deck: base para mostrar o que entra e o que sai. */
  savedPreview: DeckPreviewResponse | null;
  currentDeck: Deck | null;
  lastChanges: UpdateDeckResponse["changes"] | null;
  downloadUrl: string;
  loading: LoadingAction;
  notice: Notice | null;
  isDirty: boolean;
  isValidated: boolean;
  isConfirmed: boolean;
  isSaved: boolean;
};

export type Action =
  | { type: "SET_MODE"; mode: Mode }
  | { type: "SET_DECK_NAME"; value: string }
  | { type: "SET_DESCRIPTION"; value: string }
  | { type: "SET_CARD_LIST"; value: string }
  | { type: "SET_SELECTED_DECK"; deckId: string }
  | { type: "LOAD_DECKS_START" }
  | { type: "LOAD_DECKS_SUCCESS"; decks: Deck[] }
  | { type: "LOAD_DETAILS_START" }
  | { type: "LOAD_DETAILS_SUCCESS"; deck: Deck; cardList: string; preview: DeckPreviewResponse }
  | { type: "ACTION_START"; loading: Exclude<LoadingAction, null> }
  | { type: "PREVIEW_SUCCESS"; preview: DeckPreviewResponse }
  | { type: "CREATE_DECK_SUCCESS"; deck: Deck; preview: DeckPreviewResponse }
  | { type: "SAVE_UPDATE_SUCCESS"; deck: Deck; preview: DeckPreviewResponse; changes: UpdateDeckResponse["changes"] }
  | { type: "GENERATE_SUCCESS"; downloadUrl: string }
  | { type: "DELETE_DECK_SUCCESS"; deckId: string }
  | { type: "EDIT_DECK_SUCCESS"; deck: Deck }
  | { type: "RESTORE_DECK_SUCCESS"; deck: Deck }
  | { type: "ACTION_ERROR"; message: string }
  | { type: "SET_NOTICE"; notice: Notice | null };

export const initialState: DeckFlowState = {
  mode: "create",
  deckName: "",
  description: "",
  cardList: "",
  originalListText: "",
  validatedListText: "",
  decks: [],
  selectedDeckId: "",
  preview: null,
  savedPreview: null,
  currentDeck: null,
  lastChanges: null,
  downloadUrl: "",
  loading: null,
  notice: null,
  isDirty: true,
  isValidated: false,
  isConfirmed: false,
  isSaved: false,
};

export function hasValidationErrors(preview: DeckPreviewResponse | null) {
  return Boolean(preview && preview.errors.length > 0);
}

export function hasValidCards(preview: DeckPreviewResponse | null) {
  return Boolean(preview && preview.cards.length > 0);
}

/** Avisos que precisam sobreviver ao carregamento automatico do deck seguinte. */
function keepsNotice(state: DeckFlowState) {
  return isJustCreated(state) || Boolean(state.notice?.restoreDeckId || state.notice?.keep);
}

/** O deck acabou de ser criado aqui: ao recarregar os detalhes, mantem o aviso de sucesso. */
function isJustCreated(state: DeckFlowState) {
  return Boolean(state.currentDeck && state.currentDeck.id === state.selectedDeckId && state.notice);
}

function changesMessage(changes?: UpdateDeckResponse["changes"] | null) {
  if (!changes) {
    return "";
  }

  const added = changes.addedFromDatabase + changes.addedFromScryfall;
  return `Mantidas: ${changes.kept}. Adicionadas: ${added}. Removidas: ${changes.removed.length}.`;
}

export function reducer(state: DeckFlowState, action: Action): DeckFlowState {
  switch (action.type) {
    case "SET_MODE":
      return {
        ...initialState,
        ...(action.mode === "create" ? readDraft() : EMPTY_DRAFT),
        mode: action.mode,
        decks: state.decks,
      };

    case "SET_DECK_NAME":
      return {
        ...state,
        deckName: action.value,
        downloadUrl: "",
        notice: null,
        isConfirmed: state.isSaved ? false : state.isConfirmed,
      };

    case "SET_DESCRIPTION":
      return {
        ...state,
        description: action.value,
        downloadUrl: "",
        notice: null,
        isConfirmed: state.isSaved ? false : state.isConfirmed,
      };

    case "SET_CARD_LIST": {
      const returnedToSavedList = state.mode === "update" && Boolean(state.savedPreview) && action.value === state.originalListText;
      // So volta a "conferida" se aquela conferencia terminou sem erros.
      const returnedToValidatedList =
        state.validatedListText.length > 0 &&
        action.value === state.validatedListText &&
        hasValidCards(state.preview) &&
        !hasValidationErrors(state.preview);

      if (returnedToSavedList) {
        return {
          ...state,
          cardList: action.value,
          // A lista voltou a ser a salva: a previa salva volta junto, sem erros antigos.
          preview: state.savedPreview,
          validatedListText: state.originalListText,
          lastChanges: null,
          downloadUrl: "",
          notice: null,
          isDirty: false,
          isValidated: true,
          isConfirmed: true,
          isSaved: true,
        };
      }

      if (returnedToValidatedList) {
        return {
          ...state,
          cardList: action.value,
          downloadUrl: "",
          notice: null,
          currentDeck: state.mode === "create" ? null : state.currentDeck,
          isDirty: state.mode === "update" ? action.value !== state.originalListText : false,
          isValidated: true,
          isConfirmed: false,
          isSaved: state.mode === "update" && action.value === state.originalListText,
        };
      }

      return {
        ...state,
        cardList: action.value,
        downloadUrl: "",
        notice: null,
        currentDeck: state.mode === "create" ? null : state.currentDeck,
        isDirty: true,
        isValidated: returnedToValidatedList,
        isConfirmed: false,
        isSaved: state.mode === "update" ? state.isSaved : false,
      };
    }

    case "SET_SELECTED_DECK":
      return {
        ...state,
        selectedDeckId: action.deckId,
        preview: null,
        savedPreview: null,
        currentDeck: null,
        cardList: "",
        originalListText: "",
        validatedListText: "",
        lastChanges: null,
        downloadUrl: "",
        notice: null,
        isDirty: false,
        isValidated: false,
        isConfirmed: false,
        isSaved: false,
      };

    case "LOAD_DECKS_START":
      return { ...state, loading: state.loading ?? "decks" };

    case "LOAD_DECKS_SUCCESS":
      return {
        ...state,
        decks: action.decks,
        selectedDeckId: state.selectedDeckId || action.decks[0]?.id || "",
        loading: state.loading === "decks" ? null : state.loading,
      };

    case "LOAD_DETAILS_START":
      return { ...state, loading: "details", notice: keepsNotice(state) ? state.notice : null };

    case "LOAD_DETAILS_SUCCESS":
      return {
        ...state,
        deckName: action.deck.name,
        description: action.deck.description || "",
        cardList: action.cardList,
        originalListText: action.cardList,
        validatedListText: action.cardList,
        preview: action.preview,
        savedPreview: action.preview,
        currentDeck: action.deck,
        lastChanges: null,
        downloadUrl: "",
        loading: null,
        notice: keepsNotice(state) ? state.notice : { kind: "success", text: "Deck carregado com lista e prévia de cartas." },
        isDirty: false,
        isValidated: true,
        isConfirmed: true,
        isSaved: true,
      };

    case "ACTION_START":
      return { ...state, loading: action.loading, notice: null, downloadUrl: action.loading === "generate" ? state.downloadUrl : "" };

    case "PREVIEW_SUCCESS": {
      const valid = action.preview.cards.length > 0 && action.preview.errors.length === 0;
      const sameAsSaved = state.mode === "update" && Boolean(state.savedPreview) && state.cardList === state.originalListText;

      return {
        ...state,
        preview: action.preview,
        validatedListText: state.cardList,
        loading: null,
        lastChanges: null,
        downloadUrl: "",
        notice: valid
          ? { kind: "success", text: state.mode === "create" ? "Cartas validadas. Agora você pode criar o deck." : sameAsSaved ? "Cartas validadas. A lista é igual à salva: você já pode gerar o .apkg." : "Cartas validadas. Agora você pode salvar o deck." }
          : { kind: "error", text: "A validação encontrou cartas com erro. Corrija a lista e busque novamente." },
        isDirty: !valid || (state.mode === "update" && !sameAsSaved),
        isValidated: valid,
        // Reconferir um deck que ja esta salvo nao deve bloquear a geracao.
        isConfirmed: valid && sameAsSaved,
        isSaved: sameAsSaved,
      };
    }

    case "CREATE_DECK_SUCCESS":
      return {
        ...state,
        mode: "update",
        selectedDeckId: action.deck.id,
        decks: [action.deck, ...state.decks.filter((deck) => deck.id !== action.deck.id)],
        deckName: action.deck.name,
        description: action.deck.description || "",
        currentDeck: action.deck,
        preview: action.preview,
        savedPreview: action.preview,
        originalListText: state.cardList,
        validatedListText: state.cardList,
        loading: null,
        lastChanges: null,
        downloadUrl: "",
        notice: { kind: "success", text: "Deck criado e salvo. Agora você pode gerar o .apkg." },
        isDirty: false,
        isValidated: true,
        isConfirmed: true,
        isSaved: true,
      };

    case "SAVE_UPDATE_SUCCESS":
      return {
        ...state,
        currentDeck: action.deck,
        preview: action.preview,
        savedPreview: action.preview,
        originalListText: state.cardList,
        validatedListText: state.cardList,
        loading: null,
        lastChanges: action.changes,
        downloadUrl: "",
        notice: { kind: "success", text: `Deck salvo. ${changesMessage(action.changes)}` },
        isDirty: false,
        isValidated: true,
        isConfirmed: true,
        isSaved: true,
      };

    case "GENERATE_SUCCESS":
      return {
        ...state,
        downloadUrl: action.downloadUrl,
        loading: null,
        notice: { kind: "success", text: "Arquivo .apkg gerado. Use “Baixar .apkg” para baixar de novo." },
      };

    case "DELETE_DECK_SUCCESS": {
      const decks = state.decks.filter((deck) => deck.id !== action.deckId);

      return {
        ...initialState,
        mode: "update",
        decks,
        selectedDeckId: decks[0]?.id || "",
        loading: null,
        notice: { kind: "success", text: "Deck movido para a lixeira.", restoreDeckId: action.deckId },
      };
    }

    case "EDIT_DECK_SUCCESS":
      return {
        ...state,
        decks: state.decks.map((deck) => (deck.id === action.deck.id ? action.deck : deck)),
        currentDeck: state.currentDeck?.id === action.deck.id ? action.deck : state.currentDeck,
        deckName: action.deck.name,
        description: action.deck.description || "",
        // O arquivo gerado antes leva o nome antigo.
        downloadUrl: "",
        loading: null,
        notice: { kind: "success", text: "Nome e descrição salvos." },
      };

    case "RESTORE_DECK_SUCCESS":
      return {
        ...state,
        decks: [action.deck, ...state.decks.filter((deck) => deck.id !== action.deck.id)].sort((left, right) =>
          (right.createdAt || "").localeCompare(left.createdAt || ""),
        ),
        selectedDeckId: state.selectedDeckId || action.deck.id,
        loading: null,
        notice: { kind: "success", text: `Deck “${action.deck.name}” restaurado.`, keep: true },
      };

    case "ACTION_ERROR":
      return {
        ...state,
        loading: null,
        notice: { kind: "error", text: action.message },
      };

    case "SET_NOTICE":
      return { ...state, notice: action.notice };
  }
}
