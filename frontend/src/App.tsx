import {
  AlertCircle,
  CheckCircle2,
  ChevronsUpDown,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { DeckPicker, formatDate } from "./components/DeckPicker";
import { ApkgDialog } from "./components/ApkgDialog";
import { Dialog } from "./components/Dialog";
import { Header } from "./components/Header";
import { ListEditor, type ListEditorHandle } from "./components/ListEditor";
import { PreviewPanel } from "./components/PreviewPanel";
import { Steps, type Step } from "./components/Steps";
import { parseList, splitLines } from "./lib/cardList";
import {
  deckDetailsSchema,
  deckFormSchema,
  deckUpdateSchema,
  hasValidationErrors,
  hasValidCards,
  initialState,
  reducer,
  type Mode,
} from "./lib/deckFlow";
import { EMPTY_DRAFT, readDraft, writeDraft } from "./lib/storage";
import { accentMessage } from "./lib/text";
import {
  absoluteDownloadUrl,
  createDeck,
  deleteDeck,
  editDeck,
  generateApkg,
  getDeck,
  listDecks,
  listTrash,
  previewDeck,
  previewDeckUpdate,
  restoreDeck,
  updateDeck,
} from "./services/api";
import type { Deck, PreviewError } from "./types/api";
import "./styles.css";

const SAMPLE_LIST = `4 Lightning Bolt
2 Counterspell
1 Sol Ring
1 Out of Time`;

type FieldErrors = { deckName?: string; selectedDeckId?: string; cardList?: string };

const BUSY_TEXT = {
  preview: "Buscando cartas",
  create: "Criando o deck",
  save: "Salvando o deck",
  generate: "Gerando o pacote e baixando as imagens",
  delete: "Movendo para a lixeira",
  edit: "Salvando nome e descrição",
  restore: "Restaurando o deck",
  decks: "Carregando decks",
  details: "Carregando o deck",
} as const;

function errorReason(error: PreviewError) {
  if (error.code === "not_exact") return "Sem carta com esse nome exato. Escolha a certa:";
  if (error.code === "ambiguous") return "Pode ser mais de uma carta. Escolha a certa:";
  if (error.code === "not_found") return "Não encontrada no Scryfall";
  if (error.code === "rate_limited") return error.message;
  return accentMessage(error.message);
}

/** Conta os segundos para a pessoa saber que a espera esta andando. */
function Elapsed() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <span className="codigo" aria-hidden="true">{seconds}s</span>;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, { ...initialState, ...readDraft() });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dialog, setDialog] = useState<"decks" | "apkg" | "edit" | "delete" | "discard" | "help" | null>(null);
  const [pending, setPending] = useState<{ run: () => void } | null>(null);
  const [undoList, setUndoList] = useState<string | null>(null);
  const [tab, setTab] = useState<"lista" | "cartas">("lista");
  const [trash, setTrash] = useState<Deck[] | null>(null);
  const [editForm, setEditForm] = useState({ name: "", description: "", error: "" });
  const editor = useRef<ListEditorHandle>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const selectedDeck = useMemo(
    () => state.decks.find((deck) => deck.id === state.selectedDeckId) || null,
    [state.decks, state.selectedDeckId],
  );

  const isBusy = state.loading !== null;
  const canValidateCards = !isBusy;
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
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao carregar decks salvos.",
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
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao carregar cartas do deck.",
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

  // O rascunho do deck novo fica guardado no navegador ate o deck ser criado.
  useEffect(() => {
    if (state.mode === "create") {
      writeDraft({ deckName: state.deckName, description: state.description, cardList: state.cardList });
    }
  }, [state.mode, state.deckName, state.description, state.cardList]);

  const hasUnsavedUpdate = state.mode === "update" && Boolean(state.selectedDeckId) && state.cardList !== state.originalListText;

  useEffect(() => {
    if (!hasUnsavedUpdate) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedUpdate]);

  // Avisos de sucesso e informacao saem sozinhos; erros ficam ate serem resolvidos.
  useEffect(() => {
    if (!state.notice || state.notice.kind === "error") return;
    const timer = window.setTimeout(() => dispatch({ type: "SET_NOTICE", notice: null }), state.notice.restoreDeckId ? 20000 : 7000);
    return () => window.clearTimeout(timer);
  }, [state.notice]);

  function guard(run: () => void) {
    if (!hasUnsavedUpdate) {
      run();
      return;
    }
    setPending({ run });
    setDialog("discard");
  }

  function selectMode(nextMode: Mode) {
    if (nextMode === state.mode) return;
    guard(() => {
      setErrors({});
      setUndoList(null);
      setDialog(null);
      setTab("lista");
      dispatch({ type: "SET_MODE", mode: nextMode });
    });
  }

  function selectDeck(deckId: string) {
    if (deckId === state.selectedDeckId) {
      setDialog(null);
      if (!state.currentDeck) void loadDeckDetails(deckId);
      return;
    }
    setDialog(null);
    guard(() => {
      setErrors({});
      setUndoList(null);
      setDialog(null);
      dispatch({ type: "SET_SELECTED_DECK", deckId });
    });
  }

  function changeList(value: string) {
    setErrors((current) => ({ ...current, cardList: undefined }));
    setUndoList(null);
    dispatch({ type: "SET_CARD_LIST", value });
  }

  function replaceList(value: string) {
    const previous = state.cardList;
    changeList(value);
    setUndoList(previous);
  }

  function removeErrorLine(originalLine: string) {
    const lines = splitLines(state.cardList);
    const index = lines.findIndex((line) => line.trim() === originalLine);
    if (index >= 0) replaceList(lines.filter((_, position) => position !== index).join("\n"));
  }

  function applySuggestion(error: PreviewError, name: string) {
    const lines = splitLines(state.cardList).map((line) => {
      if (line.trim() !== error.originalLine) return line;
      const quantity = error.originalLine.match(/^(\d+)\s+/)?.[1] || "1";
      return `${quantity} ${name}`;
    });
    replaceList(lines.join("\n"));
  }

  async function loadTrash() {
    setTrash(null);
    try {
      setTrash(await listTrash());
    } catch (error) {
      setTrash([]);
      dispatch({ type: "ACTION_ERROR", message: error instanceof Error ? accentMessage(error.message) : "Falha ao abrir a lixeira." });
    }
  }

  async function handleRestoreDeck(deckId: string) {
    dispatch({ type: "ACTION_START", loading: "restore" });
    try {
      const deck = await restoreDeck(deckId);
      setTrash((current) => current?.filter((item) => item.id !== deckId) ?? null);
      dispatch({ type: "RESTORE_DECK_SUCCESS", deck });
    } catch (error) {
      dispatch({ type: "ACTION_ERROR", message: error instanceof Error ? accentMessage(error.message) : "Falha ao restaurar deck." });
    }
  }

  function openEdit() {
    const deck = state.currentDeck || selectedDeck;
    if (!deck) return;
    setEditForm({ name: deck.name, description: deck.description || "", error: "" });
    setDialog("edit");
  }

  async function handleEditDeck() {
    const validation = deckDetailsSchema.safeParse(editForm);
    if (!validation.success) {
      setEditForm((current) => ({ ...current, error: validation.error.issues[0]?.message || "Verifique os dados." }));
      return;
    }

    dispatch({ type: "ACTION_START", loading: "edit" });
    try {
      const deck = await editDeck(state.selectedDeckId, validation.data);
      setDialog(null);
      dispatch({ type: "EDIT_DECK_SUCCESS", deck });
    } catch (error) {
      const message = error instanceof Error ? accentMessage(error.message) : "Falha ao salvar nome e descrição.";
      setEditForm((current) => ({ ...current, error: message }));
      dispatch({ type: "ACTION_ERROR", message });
    }
  }

  function showValidation(issues: Array<{ path: PropertyKey[]; message: string }>) {
    const found: FieldErrors = {};
    for (const issue of issues) found[issue.path[0] as keyof FieldErrors] ??= issue.message;
    setErrors(found);
    setTab("lista");
    dispatch({ type: "SET_NOTICE", notice: { kind: "error", text: issues[0]?.message || "Verifique os dados." } });
    window.setTimeout(() => {
      if (found.deckName) nameInput.current?.focus();
      else if (found.selectedDeckId) setDialog("decks");
      else editor.current?.focus();
    });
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
      showValidation(validation.error.issues);
      return;
    }

    setErrors({});
    dispatch({ type: "ACTION_START", loading: "preview" });

    try {
      const result =
        state.mode === "create"
          ? await previewDeck(state.cardList)
          : await previewDeckUpdate(state.selectedDeckId, state.cardList);

      dispatch({ type: "PREVIEW_SUCCESS", preview: result });
      setTab(result.errors.length > 0 || result.cards.length === 0 ? "lista" : "cartas");
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao validar lista de cartas.",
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
      showValidation(validation.error.issues);
      return;
    }

    if (!canCreateDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: { kind: "error", text: "Crie o deck apenas depois de buscar cartas e resolver todos os erros de validação." },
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

      writeDraft(EMPTY_DRAFT);
      setUndoList(null);
      dispatch({ type: "CREATE_DECK_SUCCESS", deck: created.deck, preview: created.preview });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao criar deck.",
      });
    }
  }

  async function handleSaveDeck() {
    const validation = deckUpdateSchema.safeParse({
      selectedDeckId: state.selectedDeckId,
      cardList: state.cardList,
    });

    if (!validation.success) {
      showValidation(validation.error.issues);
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
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao salvar atualização do deck.",
      });
    }
  }

  async function handleGenerateApkg() {
    if (!canGenerateApkg || !state.currentDeck) {
      dispatch({
        type: "SET_NOTICE",
        notice: {
          kind: "error",
          text: "Gere o .apkg somente depois que o deck estiver salvo, confirmado e sem alterações pendentes.",
        },
      });
      return;
    }

    setDialog("apkg");
    dispatch({ type: "ACTION_START", loading: "generate" });

    try {
      const generated = await generateApkg(state.currentDeck.id);
      dispatch({ type: "GENERATE_SUCCESS", downloadUrl: absoluteDownloadUrl(generated.downloadUrl) });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao gerar arquivo .apkg.",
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

    setDialog(null);
    dispatch({ type: "ACTION_START", loading: "delete" });

    try {
      await deleteDeck(state.selectedDeckId);
      dispatch({ type: "DELETE_DECK_SUCCESS", deckId: state.selectedDeckId });
    } catch (error) {
      dispatch({
        type: "ACTION_ERROR",
        message: error instanceof Error ? accentMessage(error.message) : "Falha ao excluir deck.",
      });
    }
  }

  const lines = useMemo(() => parseList(state.cardList), [state.cardList]);
  const cardTotal = lines.reduce((sum, line) => sum + line.quantity, 0);
  const deckName = state.currentDeck?.name || selectedDeck?.name || "";
  const stale = Boolean(state.preview) && state.cardList !== state.validatedListText;
  const showDiff =
    state.mode === "update" && Boolean(state.savedPreview) && state.isDirty && state.preview !== state.savedPreview;

  // Erros que ainda estao na lista: os que a pessoa ja corrigiu somem na hora.
  const openErrors = useMemo(() => {
    const present = new Set(splitLines(state.cardList).map((line) => line.trim()));
    return (state.preview?.errors || []).filter((error) => present.has(error.originalLine));
  }, [state.cardList, state.preview]);

  const listReady = lines.length > 0 && (state.mode === "create" ? Boolean(state.deckName.trim()) : Boolean(state.selectedDeckId));
  const savedNow = state.isSaved && !state.isDirty;
  const checkFailed = !state.isValidated && openErrors.length > 0;
  const busyStep = state.loading === "preview" ? 1 : state.loading === "create" || state.loading === "save" ? 2 : state.loading === "generate" ? 3 : -1;
  const doneSteps = [listReady, state.isValidated && !hasValidationErrors(state.preview), savedNow, Boolean(state.downloadUrl)];
  const currentStep = doneSteps.findIndex((done) => !done);
  const stepState = (index: number): Step["state"] =>
    busyStep === index ? "busy" : index === 1 && checkFailed ? "error" : doneSteps[index] && (currentStep === -1 || index < currentStep) ? "done" : index === currentStep ? "current" : "waiting";

  const steps: Step[] = [
    { label: "Lista", detail: lines.length ? `${cardTotal} cartas` : "Cole suas cartas", state: stepState(0) },
    {
      label: "Conferência",
      detail: checkFailed ? `${openErrors.length} com erro` : doneSteps[1] ? "Tudo certo" : "Buscar cartas",
      state: stepState(1),
    },
    {
      label: "Salvar",
      detail: savedNow ? "Deck salvo" : state.mode === "create" ? "Criar o deck" : "Salvar mudanças",
      state: stepState(2),
    },
    { label: "Gerar .apkg", detail: state.downloadUrl ? "Arquivo pronto" : canGenerateApkg ? "Liberado" : "Para o Anki", state: stepState(3) },
  ];

  const statusText = state.isDirty && state.mode === "update" && state.selectedDeckId
    ? "Alterações pendentes"
    : state.isSaved && state.isConfirmed
      ? "Deck pronto"
      : state.isValidated
        ? "Validado"
        : "Aguardando validação";
  const statusKind = statusText === "Alterações pendentes" ? "alerta" : statusText === "Aguardando validação" ? "neutro" : "sucesso";

  let hint = "";
  if (state.downloadUrl) hint = "Arquivo pronto: baixe e importe no Anki.";
  else if (state.mode === "create" && !state.deckName.trim()) hint = "Comece dando um nome ao deck.";
  else if (state.mode === "update" && !state.selectedDeckId) hint = "Selecione um deck salvo.";
  else if (lines.length === 0) hint = "Cole a lista de cartas para continuar.";
  else if (checkFailed) hint = "Corrija as linhas com erro e busque de novo.";
  else if (canCreateDeck) hint = "Tudo conferido: crie o deck.";
  else if (canSaveDeck) hint = "Tudo conferido: salve as mudanças.";
  else if (canGenerateApkg) hint = "Deck salvo: gere o arquivo .apkg.";
  else if (!state.isValidated || state.isDirty) hint = "Busque as cartas para conferir a lista. Só depois dá para salvar e gerar o .apkg.";

  const primary: "search" | "save" | "generate" | "download" = state.downloadUrl
    ? "download"
    : canCreateDeck || canSaveDeck
      ? "save"
      : canGenerateApkg
        ? "generate"
        : "search";
  const buttonClass = (name: typeof primary) => (primary === name ? "" : "secundario");

  // Atalhos: Ctrl/Cmd+Enter busca, Ctrl/Cmd+S cria ou salva, "/" procura na previa, "?" mostra a ajuda.
  const shortcut = useRef<(event: KeyboardEvent) => void>(() => {});
  shortcut.current = (event) => {
    if (document.querySelector("dialog[open]")) return;
    const command = event.ctrlKey || event.metaKey;
    const target = event.target as HTMLElement | null;
    const typing = Boolean(target?.closest("input, textarea, select"));

    if (command && event.key === "Enter") {
      event.preventDefault();
      if (canValidateCards) void handlePreview();
    } else if (command && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (canCreateDeck) void handleCreateDeck();
      else if (canSaveDeck) void handleSaveDeck();
      else if (!isBusy && hint) dispatch({ type: "SET_NOTICE", notice: { kind: "info", text: hint } });
    } else if (!typing && !command && event.key === "/") {
      event.preventDefault();
      setTab("cartas");
      window.setTimeout(() => searchInput.current?.focus());
    } else if (!typing && !command && event.key === "?") {
      setDialog("help");
    }
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => shortcut.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const lockedCreate = state.mode === "create" && state.isSaved;

  return (
    <div className="app" data-aba={tab}>
      <Header mode={state.mode} busy={isBusy} onMode={selectMode} onHelp={() => setDialog("help")} />
      <Steps steps={steps} />

      <div className="abas" role="group" aria-label="Parte da tela">
        <button type="button" aria-pressed={tab === "lista"} onClick={() => setTab("lista")}>
          Lista{openErrors.length > 0 && <span className="contador contador-erro">{openErrors.length}</span>}
        </button>
        <button type="button" aria-pressed={tab === "cartas"} onClick={() => setTab("cartas")}>
          Cartas{state.preview && <span className="contador">{state.preview.cards.length}</span>}
        </button>
      </div>

      <main className={`bancada${!state.preview && state.loading !== "preview" && state.loading !== "details" ? " bancada-vazia" : ""}`}>
        <section className="painel" aria-labelledby="painel-titulo">
          <div className="painel-topo">
            <div className="painel-titulo">
              <h2 id="painel-titulo">{state.mode === "create" ? "Criar deck para o Anki" : "Atualizar deck para o Anki"}</h2>
              {hint && (
                <p className="dica" aria-live="polite">
                  {hint}
                </p>
              )}
            </div>
            <span className={`selo selo-${statusKind}`}>{statusText}</span>
          </div>

          <div className="painel-corpo">
            {state.mode === "create" ? (
              <div className="campos">
                <label className="campo">
                  <span>Nome do deck</span>
                  <input
                    ref={nameInput}
                    value={state.deckName}
                    onChange={(event) => {
                      setErrors((current) => ({ ...current, deckName: undefined }));
                      dispatch({ type: "SET_DECK_NAME", value: event.target.value });
                    }}
                    placeholder="Meu deck de estudos"
                    maxLength={180}
                    disabled={isBusy || lockedCreate}
                    aria-invalid={Boolean(errors.deckName)}
                    aria-describedby={errors.deckName ? "erro-nome" : undefined}
                  />
                  {errors.deckName && (
                    <span className="campo-erro" id="erro-nome">
                      <AlertCircle size={14} /> {errors.deckName}
                    </span>
                  )}
                </label>
                <label className="campo">
                  <span>
                    Descrição <span className="opcional">(opcional)</span>
                  </span>
                  <input
                    value={state.description}
                    onChange={(event) => dispatch({ type: "SET_DESCRIPTION", value: event.target.value })}
                    placeholder="Ex.: deck de comandante azul"
                    disabled={isBusy || lockedCreate}
                  />
                </label>
              </div>
            ) : (
              <div className="campo">
                <span id="rotulo-deck">Deck salvo</span>
                <div className="deck-linha">
                <button type="button" className="deck-atual" onClick={() => setDialog("decks")} disabled={isBusy} aria-labelledby="rotulo-deck deck-atual-nome">
                  <span className="deck-atual-texto">
                    <strong id="deck-atual-nome">{deckName || (state.loading === "decks" ? "Carregando…" : "Nenhum deck salvo")}</strong>
                  </span>
                  {state.loading === "decks" || state.loading === "details" ? <Loader2 className="spin" size={17} /> : <ChevronsUpDown size={17} />}
                </button>
                <button
                  type="button"
                  className="secundario quadrado deck-editar"
                  onClick={openEdit}
                  disabled={isBusy || !selectedDeck}
                  aria-label="Editar nome e descrição"
                  title="Editar nome e descrição"
                >
                  <Pencil size={16} />
                </button>
                </div>
                {errors.selectedDeckId && <span className="campo-erro"><AlertCircle size={14} /> {errors.selectedDeckId}</span>}
              </div>
            )}

            {state.mode === "update" && selectedDeck && (
              <div className="campo">
                <span id="rotulo-descricao">
                  Descrição <span className="opcional">(opcional)</span>
                </span>
                <button
                  type="button"
                  className="campo-leitura"
                  onClick={openEdit}
                  disabled={isBusy}
                  aria-labelledby="rotulo-descricao"
                  aria-describedby="descricao-valor"
                  title="Editar nome e descrição"
                >
                  <span id="descricao-valor" className={selectedDeck.description ? "" : "sutil"}>
                    {selectedDeck.description || "Sem descrição"}
                  </span>
                  <Pencil size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            <ListEditor
              ref={editor}
              value={state.cardList}
              preview={state.preview}
              disabled={isBusy || lockedCreate}
              error={errors.cardList}
              placeholder={SAMPLE_LIST}
              canUndo={undoList !== null}
              onChange={changeList}
              onReplace={replaceList}
              onUndo={() => undoList !== null && changeList(undoList)}
              onFileError={(text) => dispatch({ type: "SET_NOTICE", notice: { kind: "error", text } })}
            />

            {openErrors.length > 0 && (
              <div className="erros" role="group" aria-label="Cartas com erro">
                <h3>
                  <AlertCircle size={15} /> {openErrors.length === 1 ? "1 carta com erro" : `${openErrors.length} cartas com erro`}
                </h3>
                <ul>
                  {openErrors.map((error) => (
                    <li key={`${error.inputOrder}-${error.name}`}>
                      <div>
                        <strong className="codigo">{error.originalLine}</strong>
                        <span>{errorReason(error)}</span>
                      </div>
                      {error.suggestions && error.suggestions.length > 0 && (
                        <ul className="sugestoes" aria-label={`Sugestões para ${error.name}`}>
                          {error.suggestions.map((suggestion) => (
                            <li key={suggestion.name}>
                              <button type="button" onClick={() => applySuggestion(error, suggestion.name)} disabled={isBusy} aria-label={`Usar ${suggestion.name}`}>
                                {suggestion.image ? <img src={suggestion.image} alt="" loading="lazy" /> : <i aria-hidden="true" />}
                                <span className="sugestao-texto">
                                  <strong>{suggestion.name}</strong>
                                  <span>
                                    {suggestion.typeLine ? `${suggestion.typeLine} · ` : ""}
                                    {suggestion.source === "database" ? "Banco local" : "Scryfall"}
                                  </span>
                                </span>
                                <span className="sugestao-usar">Usar</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="erros-acoes">
                        <button
                          type="button"
                          className="texto"
                          onClick={() => editor.current?.goToLine(splitLines(state.cardList).findIndex((line) => line.trim() === error.originalLine))}
                        >
                          Ir à linha
                        </button>
                        <a className="texto" href={`https://scryfall.com/search?q=${encodeURIComponent(error.name)}`} target="_blank" rel="noreferrer">
                          Procurar <ExternalLink size={12} />
                        </a>
                        <button
                          type="button"
                          className="texto perigo"
                          onClick={() => removeErrorLine(error.originalLine)}
                          disabled={isBusy}
                          aria-label={`Remover a linha ${error.originalLine}`}
                        >
                          Remover
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="painel-pe">
            <div aria-live="polite" className="painel-aviso">
              {state.loading ? (
                <p className="aviso aviso-info">
                  <Loader2 className="spin" size={16} /> {BUSY_TEXT[state.loading]}… <Elapsed key={state.loading} />
                </p>
              ) : state.notice ? (
                <p className={`aviso aviso-${state.notice.kind}`} role={state.notice.kind === "error" ? "alert" : undefined}>
                  {state.notice.kind === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                  <span>{state.notice.text}</span>
                  {state.notice.restoreDeckId && (
                    <button type="button" className="texto aviso-acao" onClick={() => void handleRestoreDeck(state.notice!.restoreDeckId!)}>
                      Desfazer
                    </button>
                  )}
                  <button type="button" className="icone icone-mini" aria-label="Fechar aviso" onClick={() => dispatch({ type: "SET_NOTICE", notice: null })}>
                    <X size={14} />
                  </button>
                </p>
              ) : null}
            </div>

            <div className="acoes">
              <button type="button" className={buttonClass("search")} onClick={handlePreview} disabled={!canValidateCards}>
                {state.loading === "preview" ? <Loader2 className="spin" size={17} /> : <Search size={17} />}
                Buscar cartas
              </button>

              {state.mode === "create" ? (
                <button type="button" className={buttonClass("save")} onClick={handleCreateDeck} disabled={!canCreateDeck}>
                  {state.loading === "create" ? <Loader2 className="spin" size={17} /> : <Plus size={17} />}
                  Criar deck
                </button>
              ) : (
                <>
                  <button type="button" className={buttonClass("save")} onClick={handleSaveDeck} disabled={!canSaveDeck}>
                    {state.loading === "save" ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
                    Salvar deck
                  </button>
                  <button type="button" className={`${buttonClass("generate")} acao-gerar`} onClick={() => (state.downloadUrl ? setDialog("apkg") : void handleGenerateApkg())} disabled={!canGenerateApkg}>
                    {state.loading === "generate" ? <Loader2 className="spin" size={17} /> : state.downloadUrl ? <Download size={17} /> : <Wand2 size={17} />}
                    {state.downloadUrl ? "Baixar .apkg" : "Gerar .apkg"}
                  </button>
                  <button
                    type="button"
                    className="secundario perigo quadrado"
                    onClick={() => setDialog("delete")}
                    disabled={!canDeleteDeck}
                    aria-label="Excluir deck"
                    title="Excluir deck"
                  >
                    {state.loading === "delete" ? <Loader2 className="spin" size={17} /> : <Trash2 size={17} />}
                  </button>
                </>
              )}

            </div>
          </div>
        </section>

        <PreviewPanel
          preview={state.preview}
          savedPreview={state.savedPreview}
          lastChanges={state.lastChanges}
          loading={state.loading}
          stale={stale}
          showDiff={showDiff}
          title={state.mode === "create" ? state.deckName.trim() || "Novo deck" : deckName || "Deck salvo"}
          searchRef={searchInput}
          expected={lines.length}
          emptyText={
            state.mode === "create" ? (
              <>
                <strong>A bancada está livre</strong>
                <p>Dê um nome ao deck, cole a lista e toque em “Buscar cartas”. As imagens aparecem aqui para você conferir antes de salvar.</p>
                {!state.cardList && (
                  <button type="button" className="secundario" onClick={() => replaceList(SAMPLE_LIST)}>
                    Usar lista de exemplo
                  </button>
                )}
              </>
            ) : (
              <>
                <strong>{state.decks.length === 0 ? "Nenhum deck para atualizar" : "Deck não carregado"}</strong>
                <p>
                  {state.decks.length === 0
                    ? "Crie o primeiro deck ou confira se o backend está ligado e tente de novo."
                    : "Escolha um deck salvo para ver a lista e as cartas."}
                </p>
                <div className="previa-vazia-acoes">
                  <button
                    type="button"
                    className="secundario"
                    onClick={() => {
                      void loadSavedDecks();
                      if (state.selectedDeckId && !state.currentDeck) void loadDeckDetails(state.selectedDeckId);
                    }}
                  >
                    Tentar de novo
                  </button>
                  {state.decks.length > 0 && (
                    <button type="button" onClick={() => setDialog("decks")}>
                      Escolher deck
                    </button>
                  )}
                </div>
              </>
            )
          }
        />
      </main>

      {dialog === "decks" && (
        <DeckPicker
          decks={state.decks}
          selectedId={state.selectedDeckId}
          loading={isBusy}
          error={state.notice?.kind === "error" ? state.notice.text : undefined}
          onSelect={selectDeck}
          onReload={loadSavedDecks}
          trash={trash}
          onOpenTrash={loadTrash}
          onRestore={handleRestoreDeck}
          notice={state.notice?.kind === "success" ? state.notice.text : undefined}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "delete" && (
        <Dialog title="Excluir deck" onClose={() => setDialog(null)} className="dialogo-confirma">
          <p>
            Excluir <strong>“{deckName || "este deck"}”</strong>
            {selectedDeck?.createdAt && <>, criado em <span className="codigo">{formatDate(selectedDeck.createdAt)}</span></>}? Ele vai para a lixeira e pode ser restaurado em “Decks salvos”.
          </p>
          <p className="sutil">As cartas e as notas continuam guardadas. Na lixeira, o deck não pode ser atualizado nem gerar .apkg. O que já foi importado no Anki não é apagado.</p>
          <div className="dialogo-acoes">
            <button type="button" className="secundario" autoFocus onClick={() => setDialog(null)}>
              Cancelar
            </button>
            <button type="button" className="botao-perigo" onClick={handleDeleteDeck}>
              <Trash2 size={17} /> Excluir deck
            </button>
          </div>
        </Dialog>
      )}

      {dialog === "apkg" && (
        <ApkgDialog
          deckName={deckName}
          cards={state.savedPreview?.cards.length ?? 0}
          loading={state.loading === "generate"}
          downloadUrl={state.downloadUrl}
          error={state.notice?.kind === "error" ? state.notice.text : undefined}
          onRetry={() => void handleGenerateApkg()}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === "edit" && (
        <Dialog title="Editar deck" onClose={() => state.loading !== "edit" && setDialog(null)} className="dialogo-confirma">
          <form
            className="form-editar"
            onSubmit={(event) => {
              event.preventDefault();
              if (!isBusy) void handleEditDeck();
            }}
          >
            <label className="campo">
              <span>Nome do deck</span>
              <input
                autoFocus
                value={editForm.name}
                maxLength={180}
                disabled={isBusy}
                aria-invalid={Boolean(editForm.error)}
                aria-describedby={editForm.error ? "erro-editar" : undefined}
                onChange={(event) => setEditForm({ ...editForm, name: event.target.value, error: "" })}
              />
              {editForm.error && (
                <span className="campo-erro" id="erro-editar" role="alert">
                  <AlertCircle size={14} /> {editForm.error}
                </span>
              )}
            </label>
            <label className="campo">
              <span>Descrição</span>
              <input
                value={editForm.description}
                placeholder="Opcional"
                disabled={isBusy}
                onChange={(event) => setEditForm({ ...editForm, description: event.target.value })}
              />
            </label>
            {editForm.name.trim() !== deckName && (
              <div className="aviso aviso-info efeito-anki">
                <AlertCircle size={16} />
                <span>O progresso não se perde. Mas o Anki junta decks pelo nome: se este já foi importado, renomeie também dentro do Anki antes de importar o novo arquivo. Sem isso, as cartas antigas ficam no deck antigo e só as novas entram em um deck com o nome novo.</span>
              </div>
            )}
            <div className="dialogo-acoes">
              <button type="button" className="secundario" onClick={() => setDialog(null)} disabled={isBusy}>
                Cancelar
              </button>
              <button type="submit" disabled={isBusy}>
                {state.loading === "edit" ? <Loader2 className="spin" size={17} /> : <Save size={17} />} Salvar
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog === "discard" && (
        <Dialog title="Descartar mudanças?" onClose={() => setDialog(null)} className="dialogo-confirma">
          <p>A lista de <strong>“{deckName}”</strong> foi alterada e ainda não foi salva.</p>
          <div className="dialogo-acoes">
            <button type="button" className="secundario" autoFocus onClick={() => setDialog(null)}>
              Continuar editando
            </button>
            <button
              type="button"
              className="botao-perigo"
              onClick={() => {
                setDialog(null);
                pending?.run();
                setPending(null);
              }}
            >
              Descartar
            </button>
          </div>
        </Dialog>
      )}

      {dialog === "help" && (
        <Dialog title="Atalhos do teclado" onClose={() => setDialog(null)} className="dialogo-confirma">
          <dl className="atalhos">
            <div><dt><kbd>Ctrl</kbd> ou <kbd>⌘</kbd> + <kbd>Enter</kbd></dt><dd>Buscar cartas</dd></div>
            <div><dt><kbd>Ctrl</kbd> ou <kbd>⌘</kbd> + <kbd>S</kbd></dt><dd>Criar ou salvar o deck</dd></div>
            <div><dt><kbd>/</kbd></dt><dd>Procurar na prévia</dd></div>
            <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Trocar a carta ampliada</dd></div>
            <div><dt><kbd>V</kbd></dt><dd>Virar a carta ampliada</dd></div>
            <div><dt><kbd>Esc</kbd></dt><dd>Fechar a janela</dd></div>
          </dl>
        </Dialog>
      )}
    </div>
  );
}
