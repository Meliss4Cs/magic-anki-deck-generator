import { COLOR_NAMES, type ColorCode } from "../lib/cards";

/** Bolinhas simples com letra ou numero: codigo de informacao, sem usar os simbolos oficiais. */
export function ManaCost({ cost }: { cost: string }) {
  const sides = cost.split("//").map((side) => [...side.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]));
  if (sides.every((side) => side.length === 0)) return null;

  return (
    <span className="custo" role="img" aria-label={`Custo: ${cost.replace(/[{}]/g, " ").trim()}`}>
      {sides.map((side, sideIndex) => (
        <span key={sideIndex} className="custo-lado">
          {side.map((symbol, index) => {
            const [first, second] = symbol.split("/");
            const color = first in COLOR_NAMES ? first : second && second in COLOR_NAMES ? second : "C";
            return (
              <span key={index} className={`mana mana-${color as ColorCode}`}>
                {symbol.replace("/", "")}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
