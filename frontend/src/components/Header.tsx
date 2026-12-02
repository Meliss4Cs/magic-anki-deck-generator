import { Keyboard, Layers, Moon, Plus, RefreshCcw, Sun } from "lucide-react";
import { useState } from "react";
import type { Mode } from "../lib/deckFlow";
import { applyTheme, currentTheme } from "../lib/storage";

type Props = {
  mode: Mode;
  busy: boolean;
  onMode: (mode: Mode) => void;
  onHelp: () => void;
};

export function Header({ mode, busy, onMode, onHelp }: Props) {
  const [theme, setTheme] = useState(currentTheme);

  function toggleTheme() {
    const next = theme === "claro" ? "escuro" : "claro";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <header className="topo">
      <div className="marca">
        <span className="marca-simbolo" aria-hidden="true">
          <Layers size={19} strokeWidth={1.9} />
        </span>
        <div>
          <strong>Magic Anki</strong>
          <span>Deck Generator</span>
        </div>
      </div>

      <div className="segmentos" role="group" aria-label="Escolha do fluxo">
        <button type="button" aria-pressed={mode === "create"} onClick={() => onMode("create")} disabled={busy}>
          <Plus size={16} />
          Novo deck
        </button>
        <button type="button" aria-pressed={mode === "update"} onClick={() => onMode("update")} disabled={busy}>
          <RefreshCcw size={15} />
          Atualizar deck
        </button>
      </div>

      <div className="topo-acoes">
        <button type="button" className="icone icone-atalhos" onClick={onHelp} aria-label="Atalhos do teclado" title="Atalhos do teclado">
          <Keyboard size={18} />
        </button>
        <button
          type="button"
          className="icone"
          onClick={toggleTheme}
          aria-label={theme === "claro" ? "Usar tema escuro" : "Usar tema claro"}
          title={theme === "claro" ? "Usar tema escuro" : "Usar tema claro"}
        >
          {theme === "claro" ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </div>
    </header>
  );
}
