import { AlertCircle, CheckCircle2, Download, Loader2, Search, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
import { absoluteDownloadUrl, createDeck, generateApkg, previewDeck } from "./services/api";
import type { Deck, DeckPreviewResponse } from "./types/api";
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

function firstImage(card: DeckPreviewResponse["cards"][number]["card"]) {
  return card.faces[0]?.imageArtCrop || card.imageArtCrop || card.imageNormal || card.faces[0]?.imageNormal;
}

export default function App() {
  const [deckName, setDeckName] = useState("");
  const [description, setDescription] = useState("");
  const [cardList, setCardList] = useState(SAMPLE_LIST);
  const [preview, setPreview] = useState<DeckPreviewResponse | null>(null);
  const [createdDeck, setCreatedDeck] = useState<Deck | null>(null);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [loading, setLoading] = useState<"preview" | "create" | "generate" | null>(null);
  const [message, setMessage] = useState("");

  const canGenerate = useMemo(() => cardList.trim().length > 0, [cardList]);

  async function handlePreview() {
    setMessage("");
    setDownloadUrl("");
    setLoading("preview");

    try {
      const result = await previewDeck(cardList);
      setPreview(result);
      setCreatedDeck(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro ao buscar cartas.");
    } finally {
      setLoading(null);
    }
  }

  async function handleCreateAndGenerate() {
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

      setCreatedDeck(created.deck);
      setPreview(created.preview);

      setLoading("generate");

      const generated = await generateApkg(created.deck.id);

      setDownloadUrl(absoluteDownloadUrl(generated.downloadUrl));
      setMessage("Arquivo .apkg gerado com sucesso.");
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
              <h1>Criar deck Anki</h1>
            </div>

            <span className="status-pill">{preview?.cards.length || 0} cartas encontradas</span>
          </div>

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

          <label>
            Lista de cartas
            <textarea value={cardList} onChange={(event) => setCardList(event.target.value)} rows={12} />
          </label>

          <div className="actions">
            <button type="button" className="secondary" onClick={handlePreview} disabled={loading !== null || !cardList.trim()}>
              {loading === "preview" ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
              Buscar Cartas
            </button>

            <button type="button" onClick={handleCreateAndGenerate} disabled={loading !== null || !canGenerate}>
              {loading === "create" || loading === "generate" ? <Loader2 className="spin" size={18} /> : <Wand2 size={18} />}
              Gerar Arquivo .apkg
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

          {createdDeck && <p className="muted">Deck criado: {createdDeck.name}</p>}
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