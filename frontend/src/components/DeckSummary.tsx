import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { COLOR_NAMES, deckStats } from "../lib/cards";
import type { PreviewCard } from "../types/api";

/** Numeros do deck. As cores de mana aparecem so aqui e nos filtros, como codigo de informacao. */
export function DeckSummary({ cards }: { cards: PreviewCard[] }) {
  const stats = deckStats(cards);
  // No celular comeca fechado, para as cartas aparecerem logo.
  const [open, setOpen] = useState(() => !window.matchMedia("(max-width: 900px)").matches);
  const top = Math.max(1, ...stats.curve);
  const colorTotal = Math.max(1, stats.colors.reduce((sum, item) => sum + item.count, 0));

  return (
    <details className="resumo-bloco" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <BarChart3 size={15} /> Resumo do deck
        {!open && <span className="sutil">{stats.total} cartas · {stats.lands} terrenos</span>}
      </summary>
      <div className="resumo">
      <dl className="resumo-numeros">
        <div>
          <dt>Cartas</dt>
          <dd>{stats.total}</dd>
        </div>
        <div>
          <dt>Diferentes</dt>
          <dd>{stats.unique}</dd>
        </div>
        <div>
          <dt>Terrenos</dt>
          <dd>{stats.lands}</dd>
        </div>
        <div>
          <dt>Custo médio</dt>
          <dd>{stats.average === null ? "—" : stats.average.toFixed(1).replace(".", ",")}</dd>
        </div>
      </dl>

      <figure className="curva">
        <figcaption>Curva de mana</figcaption>
        <ol>
          {stats.curve.map((count, value) => (
            <li key={value} title={`Custo ${value === 7 ? "7 ou mais" : value}: ${count} cartas`}>
              <span className="curva-qtd">{count || ""}</span>
              <span className="curva-barra" style={{ height: `${count ? Math.max(2, (count / top) * 34) : 0}px` }} />
              <span className="curva-valor">{value === 7 ? "7+" : value}</span>
              <span className="so-leitor">: {count} cartas</span>
            </li>
          ))}
        </ol>
      </figure>

      <figure className="cores">
        <figcaption>Cores (sem terrenos)</figcaption>
        {stats.colors.length > 0 ? (
          <>
            <div className="cores-faixa" aria-hidden="true">
              {stats.colors.map(({ color, count }) => (
                <span key={color} className={`fundo-${color}`} style={{ flexGrow: count / colorTotal }} />
              ))}
            </div>
            <ul>
              {stats.colors.map(({ color, count }) => (
                <li key={color}>
                  <i className={`ponto fundo-${color}`} aria-hidden="true" />
                  {COLOR_NAMES[color]} <b>{count}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="sutil">Sem cartas coloridas.</p>
        )}
      </figure>
      </div>
    </details>
  );
}
