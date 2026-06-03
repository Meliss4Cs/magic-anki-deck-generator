import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Trash2,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useReducer } from "react";
import { z } from "zod";
import {
  absoluteDownloadUrl,
  createDeck,
  deleteDeck,
  generateApkg,
  getDeck,
  listDecks,
  previewDeck,
  previewDeckUpdate,
  updateDeck,
} from "./services/api";
import type { Deck, DeckPreviewResponse, UpdateDeckResponse } from "./types/api";
import "./styles.css";

const SAMPLE_LIST = `4 Lightning Bolt
2 Counterspell
1 Sol Ring
1 Out of Time`;

const deckFormSchema = z.object({
  deckName: z.string().trim().min(1, "Informe o nome do deck antes de criar."),
  description: z.string().trim().optional(),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de buscar."),
});

const deckUpdateSchema = z.object({
  selectedDeckId: z.string().trim().min(1, "Selecione um deck salvo antes de continuar."),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de buscar."),
});

type Mode = "create" | "update";
type LoadingAction = "preview" | "create" | "save" | "generate" | "delete" | "decks" | "details" | null;
type Notice = { kind: "info" | "success" | "error"; text: string };

type DeckFlowState = {
  mode: Mode;
  deckName: string;
  description: string;
  cardList: string;
  originalListText: string;
  validatedListText: string;
  decks: Deck[];
  selectedDeckId: string;
  preview: DeckPreviewResponse | null;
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

type Action =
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
  | { type: "ACTION_ERROR"; message: string }
  | { type: "SET_NOTICE"; notice: Notice | null };

const initialState: DeckFlowState = {
  mode: "create",
  deckName: "",
  description: "",
  cardList: "",
  originalListText: "",
  validatedListText: "",
  decks: [],
  selectedDeckId: "",
  preview: null,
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

function firstImage(card: DeckPreviewResponse["cards"][number]["card"]) {
  return card.imageNormal || card.faces[0]?.imageNormal || card.imageLarge || card.faces[0]?.imageLarge || card.imageArtCrop || card.faces[0]?.imageArtCrop;
}

function hasValidationErrors(preview: DeckPreviewResponse | null) {
  return Boolean(preview && preview.errors.length > 0);
}

function hasValidCards(preview: DeckPreviewResponse | null) {
  return Boolean(preview && preview.cards.length > 0);
}

function changesMessage(changes?: UpdateDeckResponse["changes"] | null) {
  if (!changes) {
    return "";
  }

  const added = changes.addedFromDatabase + changes.addedFromScryfall;
  return `Mantidas: ${changes.kept}. Adicionadas: ${added}. Removidas: ${changes.removed.length}.`;
}

function reducer(state: DeckFlowState, action: Action): DeckFlowState {
  switch (action.type) {
    case "SET_MODE":
      return {
        ...initialState,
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
      const returnedToSavedList = state.mode === "update" && action.value === state.originalListText;
      const returnedToValidatedList = action.value === state.validatedListText && state.validatedListText.length > 0;

      if (returnedToSavedList) {
        return {
          ...state,
          cardList: action.value,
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
      return { ...state, loading: "decks" };

    case "LOAD_DECKS_SUCCESS":
      return {
        ...state,
        decks: action.decks,
        selectedDeckId: state.selectedDeckId || action.decks[0]?.id || "",
        loading: null,
      };

    case "LOAD_DETAILS_START":
      return { ...state, loading: "details", notice: null };

    case "LOAD_DETAILS_SUCCESS":
      return {
        ...state,
        deckName: action.deck.name,
        description: action.deck.description || "",
        cardList: action.cardList,
        originalListText: action.cardList,
        validatedListText: action.cardList,
        preview: action.preview,
        currentDeck: action.deck,
        lastChanges: null,
        downloadUrl: "",
        loading: null,
        notice: { kind: "success", text: "Deck carregado com lista e previa de cartas." },
        isDirty: false,
        isValidated: true,
        isConfirmed: true,
        isSaved: true,
      };

    case "ACTION_START":
      return { ...state, loading: action.loading, notice: null, downloadUrl: action.loading === "generate" ? state.downloadUrl : "" };

    case "PREVIEW_SUCCESS": {
      const valid = action.preview.cards.length > 0 && action.preview.errors.length === 0;

      return {
        ...state,
        preview: action.preview,
        validatedListText: state.cardList,
        loading: null,
        lastChanges: null,
        downloadUrl: "",
        notice: valid
          ? { kind: "success", text: state.mode === "create" ? "Cartas validadas. Agora voce pode criar o deck." : "Cartas validadas. Agora voce pode salvar o deck." }
          : { kind: "error", text: "A validacao encontrou cartas com erro. Corrija a lista e busque novamente." },
        isDirty: !valid || (state.mode === "update" && state.cardList !== state.originalListText),
        isValidated: valid,
        isConfirmed: false,
        isSaved: state.mode === "update" && state.cardList === state.originalListText,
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
        originalListText: state.cardList,
        validatedListText: state.cardList,
        loading: null,
        lastChanges: null,
        downloadUrl: "",
        notice: { kind: "success", text: "Deck criado e selecionado para atualizacao." },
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
        notice: { kind: "success", text: "Arquivo .apkg gerado com sucesso." },
      };

    case "DELETE_DECK_SUCCESS": {
      const decks = state.decks.filter((deck) => deck.id !== action.deckId);

      return {
        ...initialState,
        mode: "update",
        decks,
        selectedDeckId: decks[0]?.id || "",
        loading: null,
        notice: { kind: "success", text: "Deck excluido. As cartas permanecem no banco." },
      };
    }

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

export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const selectedDeck = useMemo(
    () => state.decks.find((deck) => deck.id === state.selectedDeckId) || null,
    [state.decks, state.selectedDeckId],
  );

  const isBusy = state.loading !== null;
  const validationErrors = state.preview?.errors || [];
  const canValidateCards =
    !isBusy &&
    Boolean(state.cardList.trim()) &&
    (state.mode === "create" ? Boolean(state.deckName.trim()) : Boolean(state.selectedDeckId));
  const canCreateDeck =
    state.mode === "create" &&
    !isBusy &&
    Boolean(state.deckName.trim()) &&
    Boolean(state.cardList.trim()) &&
    state.isValidated &&
    !state.isDirty &&
    !hasValidationErrors(state.preview) &&
    hasValidCards(state.preview) &&
    !state.isSaved;
  const canSaveDeck =
    state.mode === "update" &&
    !isBusy &&
    Boolean(state.selectedDeckId) &&
    state.isValidated &&
    state.isDirty &&
    !hasValidationErrors(state.preview) &&
    hasValidCards(state.preview);
  const canGenerateApkg =
    !isBusy &&
    Boolean(state.currentDeck?.id) &&
    state.isSaved &&
    state.isConfirmed &&
    state.isValidated &&
    !state.isDirty &&
    !hasValidationErrors(state.preview);
  const canDeleteDeck = state.mode === "update" && !isBusy && Boolean(state.selectedDeckId);

  async function loadSavedDecks() {
    dispatch({ type: "LOAD_DECKS_START" });

    try {
      const decks = await listDecks();
      dispatch({ type: "LOAD_DECKS_SUCCESS", decks });

      if (decks.length === 0) {
        dispatch({ type: "SET_NOTICE", notice: { kind: "info", text: "Nenhum deck salvo encontrado." } });
      }
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao carregar decks salvos.",
      });
    }
  }

  async function loadDeckDetails(deckId: string) {
    dispatch({ type: "LOAD_DETAILS_START" });

    try {
      const details = await getDeck(deckId);
      dispatch({
        type: "LOAD_DETAILS_SUCCESS",
        deck: details.deck,
        cardList: details.cardList,
        preview: details.preview,
      });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao carregar cartas do deck.",
      });
    }
  }

  useEffect(() => {
    if (state.mode === "update") {
      void loadSavedDecks();
    }
  }, [state.mode]);

  useEffect(() => {
    if (state.mode === "update" && state.selectedDeckId) {
      void loadDeckDetails(state.selectedDeckId);
    }
  }, [state.mode, state.selectedDeckId]);

  function selectMode(nextMode: Mode) {
    dispatch({ type: "SET_MODE", mode: nextMode });
  }

  async function handlePreview() {
    const validation =
      state.mode === "create"
        ? deckFormSchema.safeParse({
            deckName: state.deckName,
            description: state.description,
            cardList: state.cardList,
          })
        : deckUpdateSchema.safeParse({
            selectedDeckId: state.selectedDeckId,
            cardList: state.cardList,
          });

    if (!validation.success) {
      dispatch({ type: "SET_NOTICE", notice: { kind: "error", text: validation.error.issues[0]?.message || "Verifique os dados." } });
      return;
    }

    dispatch({ type: "ACTION_START", loading: "preview" });

    try {
      const result =
        state.mode === "create"
          ? await previewDeck(state.cardList)
          : await previewDeckUpdate(state.selectedDeckId, state.cardList);

      dispatch({ type: "PREVIEW_SUCCESS", preview: result });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao validar lista de cartas.",
      });
    }
  }

  async function handleCreateDeck() {
    const validation = deckFormSchema.safeParse({
      deckName: state.deckName,
      description: state.description,
      cardList: state.cardList,
    });

    if (!validation.success) {
      dispatch({ type: "SET_NOTICE", notice: { kind: "error", text: validation.error.issues[0]?.message || "Verifique os dados." } });
      return;
    }

    if (!canCreateDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: { kind: "error", text: "Crie o deck apenas depois de buscar cartas e resolver todos os erros de validacao." },
      });
      return;
    }

    dispatch({ type: "ACTION_START", loading: "create" });

    try {
      const created = await createDeck({
        name: validation.data.deckName,
        description: validation.data.description || undefined,
        cardList: validation.data.cardList,
      });

      dispatch({ type: "CREATE_DECK_SUCCESS", deck: created.deck, preview: created.preview });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao criar deck.",
      });
    }
  }

  async function handleSaveDeck() {
    const validation = deckUpdateSchema.safeParse({
      selectedDeckId: state.selectedDeckId,
      cardList: state.cardList,
    });

    if (!validation.success) {
      dispatch({ type: "SET_NOTICE", notice: { kind: "error", text: validation.error.issues[0]?.message || "Verifique os dados." } });
      return;
    }

    if (!canSaveDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: { kind: "error", text: "Salve apenas depois de buscar cartas para a lista alterada." },
      });
      return;
    }

    dispatch({ type: "ACTION_START", loading: "save" });

    try {
      const updated = await updateDeck(validation.data.selectedDeckId, {
        cardList: validation.data.cardList,
      });

      dispatch({
        type: "SAVE_UPDATE_SUCCESS",
        deck: updated.deck,
        preview: updated.preview,
        changes: updated.changes,
      });
      void loadSavedDecks();
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao salvar atualizacao do deck.",
      });
    }
  }

  async function handleGenerateApkg() {
    if (!canGenerateApkg || !state.currentDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: {
          kind: "error",
          text: "Gere o .apkg somente depois que o deck estiver salvo, confirmado e sem alteracoes pendentes.",
        },
      });
      return;
    }

    dispatch({ type: "ACTION_START", loading: "generate" });

    try {
      const generated = await generateApkg(state.currentDeck.id);
      dispatch({ type: "GENERATE_SUCCESS", downloadUrl: absoluteDownloadUrl(generated.downloadUrl) });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao gerar arquivo .apkg.",
      });
    }
  }

  async function handleDeleteDeck() {
    if (!canDeleteDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: { kind: "error", text: "Selecione um deck salvo antes de excluir." },
      });
      return;
    }

    const deckName = state.currentDeck?.name || selectedDeck?.name || "este deck";
    const confirmed = window.confirm(`Excluir "${deckName}"? As cartas continuarao salvas no banco.`);

    if (!confirmed) {
      return;
    }

    dispatch({ type: "ACTION_START", loading: "delete" });

    try {
      await deleteDeck(state.selectedDeckId);
      dispatch({ type: "DELETE_DECK_SUCCESS", deckId: state.selectedDeckId });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? error.message : "Falha ao excluir deck.",
      });
    }
  }

  const statusText = state.isDirty
    ? "Alteracoes pendentes"
    : state.isSaved && state.isConfirmed
      ? "Deck pronto"
      : state.isValidated
        ? "Validado"
        : "Aguardando validacao";

  return (
    <main className="app-shell">
      <section className="workspace">
        <div className="deck-form">
          <div className="title-row">
            <div>
              <p className="eyebrow">Magic Anki Deck Generator</p>
              <h1>{state.mode === "create" ? "Criar deck Anki" : "Atualizar deck Anki"}</h1>
            </div>

            <span className="status-pill">{statusText}</span>
          </div>

          <div className="mode-switch" aria-label="Escolha do fluxo">
            <button
              type="button"
              className={state.mode === "create" ? "active" : "secondary"}
              onClick={() => selectMode("create")}
              disabled={isBusy}
            >
              <Plus size={18} />
              Novo deck
            </button>

            <button
              type="button"
              className={state.mode === "update" ? "active" : "secondary"}
              onClick={() => selectMode("update")}
              disabled={isBusy}
            >
              <RefreshCcw size={18} />
              Atualizar deck
            </button>
          </div>

          {state.mode === "create" && (
            <>
              <label>
                Nome do deck
                <input
                  value={state.deckName}
                  onChange={(event) => dispatch({ type: "SET_DECK_NAME", value: event.target.value })}
                  placeholder="Meu deck de estudos"
                  disabled={isBusy || state.isSaved}
                />
              </label>

              <label>
                Descricao
                <input
                  value={state.description}
                  onChange={(event) => dispatch({ type: "SET_DESCRIPTION", value: event.target.value })}
                  placeholder="Opcional"
                  disabled={isBusy || state.isSaved}
                />
              </label>
            </>
          )}

          {state.mode === "update" && (
            <label>
              Deck salvo
              <div className="select-row">
                <select
                  value={state.selectedDeckId}
                  onChange={(event) => dispatch({ type: "SET_SELECTED_DECK", deckId: event.target.value })}
                  disabled={isBusy}
                >
                  {state.decks.length === 0 && <option value="">Nenhum deck salvo</option>}
                  {state.decks.map((deck) => (
                    <option value={deck.id} key={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>

                <button type="button" className="icon-button secondary" onClick={loadSavedDecks} disabled={isBusy}>
                  {state.loading === "decks" ? <Loader2 className="spin" size={18} /> : <FolderOpen size={18} />}
                </button>
              </div>
            </label>
          )}

          <label>
            Lista de cartas
            <textarea
              value={state.cardList}
              onChange={(event) => dispatch({ type: "SET_CARD_LIST", value: event.target.value })}
              placeholder={SAMPLE_LIST}
              rows={12}
              disabled={isBusy || state.loading === "details" || (state.mode === "create" && state.isSaved)}
            />
          </label>

          <div className="actions">
            <button type="button" className="secondary" onClick={handlePreview} disabled={!canValidateCards}>
              {state.loading === "preview" ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
              Buscar cartas
            </button>

            {state.mode === "create" ? (
              <button type="button" onClick={handleCreateDeck} disabled={!canCreateDeck}>
                {state.loading === "create" ? <Loader2 className="spin" size={18} /> : <Plus size={18} />}
                Criar deck
              </button>
            ) : (
              <>
                <button type="button" onClick={handleSaveDeck} disabled={!canSaveDeck}>
                  {state.loading === "save" ? <Loader2 className="spin" size={18} /> : <Save size={18} />}
                  Salvar deck
                </button>

                <button type="button" onClick={handleGenerateApkg} disabled={!canGenerateApkg}>
                  {state.loading === "generate" ? <Loader2 className="spin" size={18} /> : <Wand2 size={18} />}
                  Gerar arquivo .apkg
                </button>

                <button type="button" className="danger" onClick={handleDeleteDeck} disabled={!canDeleteDeck}>
                  {state.loading === "delete" ? <Loader2 className="spin" size={18} /> : <Trash2 size={18} />}
                  Excluir deck
                </button>
              </>
            )}
          </div>

          {state.notice && (
            <div className={`notice ${state.notice.kind}`}>
              {state.notice.kind === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              {state.notice.text}
            </div>
          )}

          {state.mode === "update" && !canGenerateApkg && (
            <p className="muted">
              Para gerar o .apkg, o deck precisa estar salvo, confirmado, validado e sem alteracoes pendentes.
            </p>
          )}

          {state.downloadUrl && (
            <a className="download-button" href={state.downloadUrl}>
              <Download size={18} />
              Baixar arquivo .apkg
            </a>
          )}

          {state.currentDeck && <p className="muted">Deck ativo: {state.currentDeck.name}</p>}

          {selectedDeck && state.mode === "update" && !state.currentDeck && <p className="muted">Atualizando: {selectedDeck.name}</p>}

          {state.preview?.summary && (
            <div className="change-summary">
              <span>Total: {state.preview.summary.total}</span>
              <span>No deck: {state.preview.summary.existingInDeck}</span>
              <span>Banco: {state.preview.summary.existingInDatabase}</span>
              <span>Scryfall: {state.preview.summary.newFromScryfall}</span>
              <span>Invalidas: {state.preview.summary.invalid}</span>
              <span>Removidas: {state.preview.summary.removed}</span>
            </div>
          )}

          {state.lastChanges && (
            <div className="change-summary">
              <span>Mantidas: {state.lastChanges.kept}</span>
              <span>Banco: {state.lastChanges.addedFromDatabase}</span>
              <span>Scryfall: {state.lastChanges.addedFromScryfall}</span>
              <span>Removidas: {state.lastChanges.removed.length}</span>
            </div>
          )}
        </div>

        <div className="preview-panel">
          <div className="panel-header">
            <h2>Previa das cartas</h2>
            {state.loading === "generate" && <span>Gerando pacote...</span>}
            {state.loading === "details" && <span>Carregando deck...</span>}
          </div>

          {!state.preview && <p className="empty-state">Busque as cartas ou selecione um deck salvo para ver a previa.</p>}

          {state.preview && (
            <>
              <div className="card-grid">
                {state.preview.cards.map((item) => (
                  <article className="card-row" key={`${item.card.id}-${item.inputOrder}`}>
                    {firstImage(item.card) ? (
                      <img src={firstImage(item.card)} alt={item.card.name} />
                    ) : (
                      <div className="image-placeholder" />
                    )}

                    <span
                      className={`source-icon ${item.resolutionSource}`}
                      title={item.resolutionSource === "database" ? "Banco local" : "Scryfall"}
                      aria-label={item.resolutionSource === "database" ? "Banco local" : "Scryfall"}
                    >
                      {item.resolutionSource === "database" ? <Database size={15} /> : <Cloud size={15} />}
                    </span>
                  </article>
                ))}
              </div>

              {validationErrors.length > 0 && (
                <div className="errors">
                  <h3>Cartas com erro</h3>

                  {validationErrors.map((error) => (
                    <p key={`${error.inputOrder}-${error.name}`}>{error.message}</p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
