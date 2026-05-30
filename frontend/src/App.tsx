import { AlertCircle, CheckCircle2, Download, FolderOpen, Loader2, Plus, RefreshCcw, Search, Wand2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { absoluteDownloadUrl, createDeck, generateApkg, listDecks, previewDeck, updateDeck } from "./services/api";
import type { Deck, DeckPreviewResponse, UpdateDeckResponse } from "./types/api";
import "./styles.css";

const SAMPLE_LIST = `4 Lightning Bolt
2 Counterspell
1 Sol Ring
1 Out of Time`;

const deckFormSchema = z.object({
  deckName: z.string().trim().min(1, "Informe o nome do deck antes de gerar o arquivo .apkg."),
  description: z.string().trim().optional(),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de gerar o arquivo .apkg."),
});

const deckUpdateSchema = z.object({
  selectedDeckId: z.string().trim().min(1, "Selecione um deck salvo antes de atualizar."),
  cardList: z.string().trim().min(1, "Informe a lista de cartas antes de atualizar o deck."),
});

function firstImage(card: DeckPreviewResponse["cards"][number]["card"]) {
  return card.faces[0]?.imageArtCrop || card.imageArtCrop || card.imageNormal || card.faces[0]?.imageNormal;
}

function changesMessage(changes?: UpdateDeckResponse["changes"]) {
  if (!changes) {
    return "";
  }

  const added = changes.addedFromDatabase + changes.addedFromScryfall;
  return `Mantidas: ${changes.kept}. Adicionadas: ${added}. Removidas: ${changes.removed.length}.`;
}

export default function App() {
  const [mode, setMode] = useState<"create" | "update">("create");
  const [deckName, setDeckName] = useState("");
  const [description, setDescription] = useState("");
  const [cardList, setCardList] = useState(SAMPLE_LIST);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState("");
  const [preview, setPreview] = useState<DeckPreviewResponse | null>(null);
  const [currentDeck, setCurrentDeck] = useState<Deck | null>(null);
  const [lastChanges, setLastChanges] = useState<UpdateDeckResponse["changes"] | null>(null);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [loading, setLoading] = useState<"preview" | "create" | "update" | "generate" | "decks" | null>(null);
  const [message, setMessage] = useState("");

  const selectedDeck = useMemo(
    () => decks.find((deck) => deck.id === selectedDeckId) || null,
    [decks, selectedDeckId],
  );
  const canSubmit = useMemo(() => {
    if (!cardList.trim()) {
      return false;
    }

    if (mode === "create") {
      return true;
    }

    return Boolean(selectedDeckId);
  }, [cardList, mode, selectedDeckId]);

  async function loadSavedDecks() {
    setLoading("decks");

    try {
      const result = await listDecks();
      setDecks(result);

      if (!selectedDeckId && result[0]) {
        setSelectedDeckId(result[0].id);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro ao carregar decks salvos.");
    } finally {
      setLoading(null);
    }
  }

  useEffect(() => {
    if (mode === "update") {
      void loadSavedDecks();
    }
  }, [mode]);

  function selectMode(nextMode: "create" | "update") {
    setMode(nextMode);
    setMessage("");
    setDownloadUrl("");
    setCurrentDeck(null);
    setLastChanges(null);
  }

  async function handlePreview() {
    setMessage("");
    setDownloadUrl("");
    setLoading("preview");

    try {
      const result = await previewDeck(cardList);
      setPreview(result);
      setCurrentDeck(null);
      setLastChanges(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro ao buscar cartas.");
    } finally {
      setLoading(null);
    }
  }

  async function handleSubmitAndGenerate() {
    if (mode === "update") {
      const validation = deckUpdateSchema.safeParse({
        selectedDeckId,
        cardList,
      });

      if (!validation.success) {
        setMessage(validation.error.issues[0]?.message || "Verifique os dados do formulário.");
        return;
      }

      setMessage("");
      setDownloadUrl("");
      setLoading("update");

      try {
        const updated = await updateDeck(validation.data.selectedDeckId, {
          cardList: validation.data.cardList,
        });

        setCurrentDeck(updated.deck);
        setPreview(updated.preview);
        setLastChanges(updated.changes);
        setLoading("generate");

        const generated = await generateApkg(updated.deck.id);

        setDownloadUrl(absoluteDownloadUrl(generated.downloadUrl));
        setMessage(`Deck atualizado e arquivo .apkg gerado. ${changesMessage(updated.changes)}`);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Erro ao atualizar deck.");
      } finally {
        setLoading(null);
      }

      return;
    }

    const validation = deckFormSchema.safeParse({
      deckName,
      description,
      cardList,
    });

    if (!validation.success) {
      setMessage(validation.error.issues[0]?.message || "Verifique os dados do formulário.");
      return;
    }

    setMessage("");
    setDownloadUrl("");
    setLoading("create");

    try {
      const created = await createDeck({
        name: validation.data.deckName,
        description: validation.data.description || undefined,
        cardList: validation.data.cardList,
      });

      setCurrentDeck(created.deck);
      setPreview(created.preview);
      setLastChanges(null);

      setLoading("generate");

      const generated = await generateApkg(created.deck.id);

      setDownloadUrl(absoluteDownloadUrl(generated.downloadUrl));
      setMessage("Arquivo .apkg gerado com sucesso.");
      void loadSavedDecks();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro ao gerar arquivo .apkg.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <div className="deck-form">
          <div className="title-row">
            <div>
              <p className="eyebrow">Magic Anki Deck Generator</p>
              <h1>{mode === "create" ? "Criar deck Anki" : "Atualizar deck Anki"}</h1>
            </div>

            <span className="status-pill">{preview?.cards.length || 0} cartas encontradas</span>
          </div>

          <div className="mode-switch" aria-label="Escolha do fluxo">
            <button
              type="button"
              className={mode === "create" ? "active" : "secondary"}
              onClick={() => selectMode("create")}
            >
              <Plus size={18} />
              Criar novo deck
            </button>

            <button
              type="button"
              className={mode === "update" ? "active" : "secondary"}
              onClick={() => selectMode("update")}
            >
              <RefreshCcw size={18} />
              Atualizar deck existente
            </button>
          </div>

          {mode === "create" && (
            <>
              <label>
                Nome do deck
                <input
                  value={deckName}
                  onChange={(event) => setDeckName(event.target.value)}
                  placeholder="Meu deck de estudos"
                />
              </label>

              <label>
                Descricao
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Opcional"
                />
              </label>
            </>
          )}

          {mode === "update" && (
            <label>
              Deck salvo
              <div className="select-row">
                <select
                  value={selectedDeckId}
                  onChange={(event) => setSelectedDeckId(event.target.value)}
                  disabled={loading !== null}
                >
                  {decks.length === 0 && <option value="">Nenhum deck salvo</option>}
                  {decks.map((deck) => (
                    <option value={deck.id} key={deck.id}>
                      {deck.name}
                    </option>
                  ))}
                </select>

                <button type="button" className="icon-button secondary" onClick={loadSavedDecks} disabled={loading !== null}>
                  {loading === "decks" ? <Loader2 className="spin" size={18} /> : <FolderOpen size={18} />}
                </button>
              </div>
            </label>
          )}

          <label>
            Lista de cartas
            <textarea value={cardList} onChange={(event) => setCardList(event.target.value)} rows={12} />
          </label>

          <div className="actions">
            <button type="button" className="secondary" onClick={handlePreview} disabled={loading !== null || !cardList.trim()}>
              {loading === "preview" ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
              Buscar Cartas
            </button>

            <button type="button" onClick={handleSubmitAndGenerate} disabled={loading !== null || !canSubmit}>
              {loading === "create" || loading === "update" || loading === "generate" ? (
                <Loader2 className="spin" size={18} />
              ) : (
                <Wand2 size={18} />
              )}
              {mode === "create" ? "Criar e gerar .apkg" : "Atualizar e gerar .apkg"}
            </button>
          </div>

          {message && (
            <div className={downloadUrl ? "notice success" : "notice"}>
              {downloadUrl ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              {message}
            </div>
          )}

          {downloadUrl && (
            <a className="download-button" href={downloadUrl}>
              <Download size={18} />
              Baixar arquivo .apkg
            </a>
          )}

          {currentDeck && <p className="muted">Deck ativo: {currentDeck.name}</p>}

          {selectedDeck && mode === "update" && !currentDeck && <p className="muted">Atualizando: {selectedDeck.name}</p>}

          {lastChanges && (
            <div className="change-summary">
              <span>Mantidas: {lastChanges.kept}</span>
              <span>Banco: {lastChanges.addedFromDatabase}</span>
              <span>Scryfall: {lastChanges.addedFromScryfall}</span>
              <span>Removidas: {lastChanges.removed.length}</span>
            </div>
          )}
        </div>

        <div className="preview-panel">
          <div className="panel-header">
            <h2>Previa das cartas</h2>
            {loading === "generate" && <span>Gerando pacote...</span>}
          </div>

          {!preview && <p className="empty-state">Busque as cartas para ver a previa antes de gerar o arquivo.</p>}

          {preview && (
            <>
              <div className="card-grid">
                {preview.cards.map((item) => (
                  <article className="card-row" key={`${item.card.id}-${item.inputOrder}`}>
                    {firstImage(item.card) ? (
                      <img src={firstImage(item.card)} alt={item.card.name} />
                    ) : (
                      <div className="image-placeholder" />
                    )}

                    <div>
                      <strong>
                        {item.quantity}x {item.card.name}
                      </strong>
                      <span>{item.card.typeLine || item.originalInputName}</span>
                      <small>{item.resolutionSource === "database" ? "Banco local" : "Scryfall"}</small>
                    </div>
                  </article>
                ))}
              </div>

              {preview.errors.length > 0 && (
                <div className="errors">
                  <h3>Cartas com erro</h3>

                  {preview.errors.map((error) => (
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
