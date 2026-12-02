import { ArchiveRestore, Check, Loader2, RefreshCcw, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { normalizeName } from "../lib/cards";
import type { Deck } from "../types/api";
import { Dialog } from "./Dialog";

type Props = {
  decks: Deck[];
  selectedId: string;
  loading: boolean;
  error?: string;
  onSelect: (deckId: string) => void;
  onReload: () => void;
  onClose: () => void;
  trash: Deck[] | null;
  onOpenTrash: () => void;
  onRestore: (deckId: string) => void;
  notice?: string;
};

export function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function DeckPicker({ decks, selectedId, loading, error, onSelect, onReload, onClose, trash, onOpenTrash, onRestore, notice }: Props) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"decks" | "trash">("decks");
  const source = view === "decks" ? decks : trash || [];
  const waiting = view === "trash" && trash === null;
  const term = normalizeName(query);
  const visible = source.filter((deck) => normalizeName(`${deck.name} ${deck.description || ""}`).includes(term));
  const nameCount = new Map<string, number>();
  for (const deck of source) nameCount.set(normalizeName(deck.name), (nameCount.get(normalizeName(deck.name)) || 0) + 1);

  return (
    <Dialog title="Decks salvos" onClose={onClose} className="dialogo-decks">
      <div className="segmentos" role="group" aria-label="Quais decks mostrar">
        <button type="button" aria-pressed={view === "decks"} onClick={() => setView("decks")}>
          Ativos <span className="contador">{decks.length}</span>
        </button>
        <button
          type="button"
          aria-pressed={view === "trash"}
          onClick={() => {
            setView("trash");
            onOpenTrash();
          }}
        >
          <Trash2 size={15} /> Lixeira
        </button>
      </div>
      <div className="decks-busca">
        <label className="busca">
          <Search size={16} aria-hidden="true" />
          <span className="so-leitor">Procurar deck</span>
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Procurar por nome ou descrição" />
        </label>
        <button type="button" className="secundario quadrado" onClick={view === "decks" ? onReload : onOpenTrash} disabled={loading} aria-label="Recarregar decks" title="Recarregar decks">
          {loading ? <Loader2 className="spin" size={17} /> : <RefreshCcw size={17} />}
        </button>
      </div>

      {error && <p className="aviso aviso-error">{error}</p>}
      {view === "trash" && notice && <p className="aviso aviso-success" aria-live="polite">{notice}</p>}

      {waiting ? (
        <p className="vazio">Abrindo a lixeira…</p>
      ) : visible.length === 0 ? (
        <p className="vazio">{source.length === 0 ? (view === "decks" ? "Nenhum deck salvo encontrado." : "A lixeira está vazia.") : "Nenhum deck com esse nome."}</p>
      ) : (
        <ul className="decks-lista">
          {visible.map((deck) =>
            view === "trash" ? (
              <li key={deck.id} className="deck-item deck-lixeira">
                <span className="deck-item-texto">
                  <strong>{deck.name}</strong>
                  {deck.description && <span>{deck.description}</span>}
                  <span className="codigo">
                    Excluído em {formatDate(deck.updatedAt)} · ID {deck.ankiDeckId.slice(-4)}
                  </span>
                </span>
                <button type="button" className="secundario" disabled={loading} onClick={() => onRestore(deck.id)} aria-label={`Restaurar ${deck.name}`}>
                  <ArchiveRestore size={16} /> Restaurar
                </button>
              </li>
            ) : (
            <li key={deck.id}>
              <button
                type="button"
                className="deck-item"
                aria-current={deck.id === selectedId ? "true" : undefined}
                disabled={loading}
                onClick={() => onSelect(deck.id)}
              >
                <span className="deck-item-texto">
                  <strong>{deck.name}</strong>
                  {deck.description && <span>{deck.description}</span>}
                  <span className="codigo">
                    {formatDate(deck.createdAt)}
                    {nameCount.get(normalizeName(deck.name))! > 1 && ` · ID ${deck.ankiDeckId.slice(-4)}`}
                  </span>
                </span>
                {deck.id === selectedId && <Check size={17} aria-label="Selecionado" />}
              </button>
            </li>
            ),
          )}
        </ul>
      )}
    </Dialog>
  );
}
