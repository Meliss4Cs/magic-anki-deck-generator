import { ArrowDownAZ, FilterX, Grid2x2, LayoutGrid, List, Rows3, Search, Square, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode, type RefObject } from "react";
import { COLOR_NAMES, COLORS, cardColors, cardType, deckStats, firstImage, hasDifferentName, manaValue, normalizeName, type ColorCode } from "../lib/cards";
import type { LoadingAction } from "../lib/deckFlow";
import { readValue, writeValue } from "../lib/storage";
import type { DeckPreviewResponse, PreviewCard, UpdateDeckResponse } from "../types/api";
import { CardTile } from "./CardTile";
import { CardZoom } from "./CardZoom";
import { DeckSummary } from "./DeckSummary";

type Props = {
  preview: DeckPreviewResponse | null;
  savedPreview: DeckPreviewResponse | null;
  lastChanges: UpdateDeckResponse["changes"] | null;
  loading: LoadingAction;
  stale: boolean;
  showDiff: boolean;
  title: string;
  searchRef: RefObject<HTMLInputElement | null>;
  emptyText: ReactNode;
  expected: number;
};

type Sort = "lista" | "nome" | "custo" | "cor" | "quantidade";
type Origin = "todas" | "banco" | "scryfall" | "entra" | "conferir";
type View = "grade" | "lista";
type Size = "p" | "m" | "g";

const ALL_COLORS = [...COLORS, "C"] as ColorCode[];

export function PreviewPanel(props: Props) {
  const { preview, savedPreview, loading, stale } = props;
  const [query, setQuery] = useState("");
  const [colors, setColors] = useState<ColorCode[]>([]);
  const [type, setType] = useState("");
  const [origin, setOrigin] = useState<Origin>("todas");
  const [sort, setSort] = useState<Sort>("lista");
  const [view, setView] = useState<View>(() => (readValue("magic-anki:vista") === "lista" ? "lista" : "grade"));
  const [size, setSize] = useState<Size>(() => {
    const saved = readValue("magic-anki:tamanho");
    return saved === "p" || saved === "g" ? saved : "m";
  });
  const [zoom, setZoom] = useState<number | null>(null);

  const cards = preview?.cards || [];
  const savedIds = useMemo(() => new Set(savedPreview?.cards.map((item) => item.card.id) || []), [savedPreview]);
  const isNew = (item: PreviewCard) => props.showDiff && !savedIds.has(item.card.id);
  const leaving = useMemo(() => {
    if (!props.showDiff || !preview) return [];
    const ids = new Set(preview.cards.map((item) => item.card.id));
    return (savedPreview?.cards || []).filter((item) => !ids.has(item.card.id));
  }, [preview, props.showDiff, savedPreview]);

  const types = useMemo(() => deckStats(cards).types, [cards]);
  const presentColors = useMemo(() => new Set(cards.flatMap((item) => cardColors(item.card))), [cards]);
  const differentCount = useMemo(() => cards.filter(hasDifferentName).length, [cards]);

  // Outra conferencia ou outro deck: os filtros antigos nao devem esconder cartas.
  useEffect(() => {
    setQuery("");
    setColors([]);
    setType("");
    setOrigin("todas");
    setZoom(null);
  }, [preview]);

  const visible = useMemo(() => {
    const term = normalizeName(query);
    const list = cards.filter((item) => {
      if (term && !normalizeName(`${item.card.name} ${item.originalInputName} ${item.card.typeLine || ""}`).includes(term)) return false;
      if (colors.length && !cardColors(item.card).some((color) => colors.includes(color))) return false;
      if (type && cardType(item.card) !== type) return false;
      if (origin === "banco" && item.resolutionSource !== "database") return false;
      if (origin === "scryfall" && item.resolutionSource !== "scryfall") return false;
      if (origin === "entra" && !isNew(item)) return false;
      if (origin === "conferir" && !hasDifferentName(item)) return false;
      return true;
    });
    const byName = (a: PreviewCard, b: PreviewCard) => a.card.name.localeCompare(b.card.name);
    const colorRank = (item: PreviewCard) => {
      const own = cardColors(item.card);
      return own.length > 1 ? 10 : ALL_COLORS.indexOf(own[0]);
    };
    if (sort === "nome") list.sort(byName);
    if (sort === "custo") list.sort((a, b) => manaValue(a.card) - manaValue(b.card) || byName(a, b));
    if (sort === "cor") list.sort((a, b) => colorRank(a) - colorRank(b) || byName(a, b));
    if (sort === "quantidade") list.sort((a, b) => b.quantity - a.quantity || byName(a, b));
    return list;
  }, [cards, query, colors, type, origin, sort, savedIds, props.showDiff]);

  const filtering = Boolean(query || colors.length || type || origin !== "todas");
  const searching = loading === "preview" || loading === "details";
  const summary = preview?.summary;

  function clearFilters() {
    setQuery("");
    setColors([]);
    setType("");
    setOrigin("todas");
  }

  return (
    <section className="previa" aria-label="Prévia das cartas" aria-busy={searching}>
      <div className="previa-topo">
        <div>
          <h1>{props.title}</h1>
          <p className="sutil" aria-live="polite">
            {searching
              ? loading === "preview"
                ? "Buscando as cartas…"
                : "Carregando deck…"
              : preview
                ? filtering
                  ? `${visible.length} de ${cards.length} na prévia`
                  : `${cards.length} ${cards.length === 1 ? "linha" : "linhas"} na prévia`
                : "Prévia das cartas"}
          </p>
        </div>
        <div className="previa-lado">
        {stale && !searching && (
          <span className="selo selo-alerta">
            <TriangleAlert size={12} /> Lista mudou: busque de novo
          </span>
        )}
        {!searching && cards.length > 0 && (
              <div className="visao" role="group" aria-label="Tamanho e visualização">
                {view === "grade" &&
                  (
                    [
                      ["p", "Cartas pequenas", <LayoutGrid size={15} key="p" />],
                      ["m", "Cartas médias", <Grid2x2 size={15} key="m" />],
                      ["g", "Cartas grandes", <Square size={15} key="g" />],
                    ] as Array<[Size, string, ReactNode]>
                  ).map(([key, label, icon]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={size === key}
                      aria-label={label}
                      title={label}
                      onClick={() => {
                        setSize(key);
                        writeValue("magic-anki:tamanho", key);
                      }}
                    >
                      {icon}
                    </button>
                  ))}
                <button
                  type="button"
                  aria-pressed={view === "lista"}
                  aria-label={view === "lista" ? "Ver em grade" : "Ver em lista"}
                  title={view === "lista" ? "Ver em grade" : "Ver em lista"}
                  onClick={() => {
                    const next = view === "lista" ? "grade" : "lista";
                    setView(next);
                    writeValue("magic-anki:vista", next);
                  }}
                >
                  {view === "lista" ? <Rows3 size={15} /> : <List size={15} />}
                </button>
              </div>
        )}
        </div>
      </div>

      {searching && (
        <>
          <p className="aviso aviso-info previa-espera">
            {loading === "preview"
              ? "Cartas já salvas aparecem na hora. Cada carta nova leva cerca de 1 segundo no Scryfall."
              : "Trazendo a lista e as imagens deste deck."}
          </p>
          <div className="grade grade-m" aria-hidden="true">
            {Array.from({ length: Math.min(12, Math.max(4, props.expected || 8)) }, (_, index) => (
              <div className="esqueleto" key={index} />
            ))}
          </div>
        </>
      )}

      {!searching && !preview && <div className="previa-vazia">{props.emptyText}</div>}

      {!searching && preview && (
        <>
          {summary && (
            <ul className="conferencia" aria-label="Resultado da conferência">
              <li>Total <b>{summary.total}</b></li>
              <li>No deck <b>{summary.existingInDeck}</b></li>
              <li>Banco <b>{summary.existingInDatabase}</b></li>
              <li className="info">Scryfall <b>{summary.newFromScryfall}</b></li>
              <li className={summary.invalid ? "erro" : ""}>Inválidas <b>{summary.invalid}</b></li>
              <li className={summary.removed ? "alerta" : ""}>Removidas <b>{summary.removed}</b></li>
            </ul>
          )}

          {props.lastChanges && (
            <div className="mudancas">
              <strong>O que mudou ao salvar</strong>
              <span>Mantidas <b>{props.lastChanges.kept}</b></span>
              <span>Do banco <b>{props.lastChanges.addedFromDatabase}</b></span>
              <span>Do Scryfall <b>{props.lastChanges.addedFromScryfall}</b></span>
              <span>Removidas <b>{props.lastChanges.removed.length}</b></span>
              {props.lastChanges.removed.length > 0 && (
                <p className="sutil">
                  Saíram: {props.lastChanges.removed.map((item) => item.name).join(", ")}. Se já importou este deck, apague essas cartas também no Anki.
                </p>
              )}
            </div>
          )}

          {leaving.length > 0 && (
            <div className="saem">
              <div>
                <strong>{leaving.length === 1 ? "1 carta sai do deck" : `${leaving.length} cartas saem do deck`} quando você salvar</strong>
                <span>Elas continuam guardadas no banco. No aplicativo Anki, a exclusão é manual.</span>
              </div>
              <ul>
                {leaving.map((item) => (
                  <li key={item.card.id}>
                    {firstImage(item.card) && <img src={firstImage(item.card)} alt="" loading="lazy" />}
                    {item.card.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {cards.length > 0 && <DeckSummary cards={cards} />}

          {cards.length > 0 && (
            <div className="filtros">
              <label className="busca">
                <Search size={16} aria-hidden="true" />
                <span className="so-leitor">Procurar carta na prévia</span>
                <input ref={props.searchRef} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Procurar carta ou tipo" />
              </label>

              <div className="filtro-cores" role="group" aria-label="Filtrar por cor">
                {ALL_COLORS.filter((color) => presentColors.has(color)).map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`cor-botao mana-${color}`}
                    aria-pressed={colors.includes(color)}
                    aria-label={COLOR_NAMES[color]}
                    title={COLOR_NAMES[color]}
                    onClick={() => setColors((list) => (list.includes(color) ? list.filter((item) => item !== color) : [...list, color]))}
                  >
                    {color}
                  </button>
                ))}
              </div>

              <select aria-label="Filtrar por tipo" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="">Todos os tipos</option>
                {types.map((item) => (
                  <option key={item.type} value={item.type}>
                    {item.type} ({item.count})
                  </option>
                ))}
              </select>

              <select aria-label="Filtrar por origem" value={origin} onChange={(event) => setOrigin(event.target.value as Origin)}>
                <option value="todas">Todas as origens</option>
                <option value="banco">Banco local</option>
                <option value="scryfall">Scryfall</option>
                {props.showDiff && <option value="entra">Entram no deck</option>}
                {differentCount > 0 && <option value="conferir">Nome para conferir ({differentCount})</option>}
              </select>

              <label className="ordenar">
                <ArrowDownAZ size={16} aria-hidden="true" />
                <span className="so-leitor">Ordenar por</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  <option value="lista">Ordem da lista</option>
                  <option value="nome">Nome</option>
                  <option value="custo">Custo de mana</option>
                  <option value="cor">Cor</option>
                  <option value="quantidade">Quantidade</option>
                </select>
              </label>

              {filtering && (
                <button type="button" className="texto" onClick={clearFilters}>
                  <FilterX size={15} /> Limpar filtros
                </button>
              )}
            </div>
          )}

          {cards.length === 0 ? (
            <div className="previa-vazia">
              <strong>Nenhuma carta válida nesta lista</strong>
              <p>Corrija as linhas marcadas ao lado e busque de novo.</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="previa-vazia">
              <strong>Nenhuma carta com esses filtros</strong>
              <button type="button" className="secundario" onClick={clearFilters}>
                Limpar filtros
              </button>
            </div>
          ) : (
            <ul className={view === "grade" ? `grade grade-${size}` : "linhas"}>
              {visible.map((item, index) => (
                <CardTile key={`${item.card.id}-${item.inputOrder}`} item={item} isNew={isNew(item)} view={view} onOpen={() => setZoom(index)} />
              ))}
            </ul>
          )}
        </>
      )}

      {zoom !== null && visible[zoom] && <CardZoom cards={visible} index={zoom} onIndex={setZoom} onClose={() => setZoom(null)} />}
    </section>
  );
}
