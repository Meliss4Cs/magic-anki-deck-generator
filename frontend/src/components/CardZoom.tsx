import { ChevronLeft, ChevronRight, ExternalLink, Repeat2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cardSides, hasDifferentName } from "../lib/cards";
import type { PreviewCard } from "../types/api";
import { Dialog } from "./Dialog";
import { ManaCost } from "./ManaCost";

type Props = { cards: PreviewCard[]; index: number; onIndex: (index: number) => void; onClose: () => void };

export function CardZoom({ cards, index, onIndex, onClose }: Props) {
  const item = cards[index];
  const [side, setSide] = useState(0);

  useEffect(() => setSide(0), [index]);

  const sides = cardSides(item.card);
  const current = sides[Math.min(side, sides.length - 1)];
  const move = (step: number) => onIndex((index + step + cards.length) % cards.length);

  return (
    <Dialog
      title={current.name}
      onClose={onClose}
      className="dialogo-carta"
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") move(1);
        if (event.key === "ArrowLeft") move(-1);
        if (event.key.toLowerCase() === "v" && sides.length > 1) setSide((value) => (value + 1) % sides.length);
      }}
    >
      <div className="zoom">
        <div className="zoom-imagem">
          {current.large ? <img src={current.large} alt={`Carta ${current.name}`} /> : <div className="sem-imagem">{current.name}</div>}
        </div>

        <div className="zoom-texto">
          <div className="zoom-linha">
            <ManaCost cost={current.manaCost} />
            <span className="qtd">×{item.quantity}</span>
          </div>
          {current.typeLine && <p className="zoom-tipo">{current.typeLine}</p>}
          {current.oracleText && <p className="zoom-regras">{current.oracleText}</p>}

          <dl className="zoom-dados">
            <div>
              <dt>Origem</dt>
              <dd>{item.resolutionSource === "database" ? "Banco local" : "Scryfall"}</dd>
            </div>
            <div>
              <dt>Nome na lista</dt>
              <dd className={hasDifferentName(item) ? "texto-alerta" : ""}>{item.originalInputName}</dd>
            </div>
            {item.card.setCode && (
              <div>
                <dt>Edição</dt>
                <dd className="codigo">
                  {item.card.setCode.toUpperCase()} {item.card.collectorNumber ? `#${item.card.collectorNumber}` : ""}
                </dd>
              </div>
            )}
          </dl>

          {item.card.setCode && item.card.collectorNumber && (
            <a className="link-externo" href={`https://scryfall.com/card/${item.card.setCode}/${item.card.collectorNumber}`} target="_blank" rel="noreferrer">
              Ver no Scryfall <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>

      <footer className="zoom-pe">
        <button type="button" className="secundario" onClick={() => move(-1)}>
          <ChevronLeft size={17} /> Anterior
        </button>
        <span className="codigo">
          {index + 1} / {cards.length}
        </span>
        {sides.length > 1 && (
          <button type="button" className="secundario" onClick={() => setSide((value) => (value + 1) % sides.length)}>
            <Repeat2 size={17} /> Virar
          </button>
        )}
        <button type="button" className="secundario" onClick={() => move(1)}>
          Próxima <ChevronRight size={17} />
        </button>
      </footer>
    </Dialog>
  );
}
