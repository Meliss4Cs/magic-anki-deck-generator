import { Cloud, Database, Repeat2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { cardSides, cardType, firstImage, hasDifferentName } from "../lib/cards";
import type { PreviewCard } from "../types/api";
import { ManaCost } from "./ManaCost";

type Props = { item: PreviewCard; isNew: boolean; view: "grade" | "lista"; onOpen: () => void };

function Source({ item }: { item: PreviewCard }) {
  const text = item.resolutionSource === "database" ? "Banco local" : "Scryfall";
  return (
    <span className={`origem origem-${item.resolutionSource}`} title={text} role="img" aria-label={text}>
      {item.resolutionSource === "database" ? <Database size={13} /> : <Cloud size={13} />}
    </span>
  );
}

export function CardTile({ item, isNew, view, onOpen }: Props) {
  const sides = cardSides(item.card);
  const [side, setSide] = useState(0);
  const [broken, setBroken] = useState(false);
  const current = sides[side] || sides[0];
  const image = side === 0 ? firstImage(item.card) : current.image;
  const different = hasDifferentName(item);

  const picture =
    image && !broken ? (
      <img src={image} alt={view === "grade" ? item.card.name : ""} loading="lazy" onError={() => setBroken(true)} />
    ) : (
      <span className="sem-imagem">{item.card.name}</span>
    );

  if (view === "lista") {
    return (
      <li className="linha-carta">
        <button type="button" onClick={onOpen} aria-label={`Ampliar ${item.card.name}`}>
          <span className="qtd">{item.quantity}</span>
          <span className="linha-mini">{picture}</span>
          <span className="linha-nome">
            <strong>{item.card.name}</strong>
            <span>
              {cardType(item.card)}
              {different && <em> · digitado: {item.originalInputName}</em>}
            </span>
          </span>
          <ManaCost cost={current.manaCost} />
          {isNew && <span className="selo selo-nova">Entra</span>}
          <Source item={item} />
        </button>
      </li>
    );
  }

  return (
    <li className="carta">
      <button type="button" className="carta-imagem" onClick={onOpen} aria-label={`Ampliar ${item.card.name}`}>
        {picture}
      </button>
      {item.quantity > 1 && <span className="carta-qtd">×{item.quantity}</span>}
      <span className="carta-selos">
        {isNew && <span className="selo selo-nova">Entra</span>}
        {different && (
          <span className="selo selo-alerta" title={`Digitado: ${item.originalInputName}`}>
            <TriangleAlert size={11} /> Conferir
          </span>
        )}
      </span>
      {sides.length > 1 && (
        <button type="button" className="carta-virar" onClick={() => setSide((value) => (value + 1) % sides.length)} aria-label={`Virar ${item.card.name}`} title="Virar carta">
          <Repeat2 size={15} />
        </button>
      )}
      <span className="carta-legenda">
        <span className="carta-nome" title={item.card.name}>
          {side === 0 ? item.card.name : current.name}
        </span>
        <Source item={item} />
      </span>
      {different && <span className="carta-digitado">Digitado: {item.originalInputName}</span>}
    </li>
  );
}
