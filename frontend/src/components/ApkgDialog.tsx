import { AlertCircle, Download, RefreshCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog } from "./Dialog";

type Props = {
  deckName: string;
  cards: number;
  loading: boolean;
  downloadUrl: string;
  error?: string;
  onRetry: () => void;
  onClose: () => void;
};

/** Desenho do pacote: cartas caem na caixa enquanto gera; no fim a caixa fecha com um selo. */
function PackageArt({ state }: { state: "loading" | "done" | "error" }) {
  return (
    <div className={`pacote pacote-${state}`} aria-hidden="true">
      <svg viewBox="0 0 200 150" role="presentation">
        <ellipse className="pacote-sombra" cx="100" cy="138" rx="62" ry="7" />
        <g className="pacote-cartas">
          <rect className="carta-voo carta-voo-1" x="74" y="8" width="40" height="56" rx="5" />
          <rect className="carta-voo carta-voo-2" x="86" y="4" width="40" height="56" rx="5" />
          <rect className="carta-voo carta-voo-3" x="80" y="12" width="40" height="56" rx="5" />
        </g>
        <path className="pacote-fundo" d="M44 70h112l-8 62a6 6 0 0 1-6 5H58a6 6 0 0 1-6-5z" />
        <path className="pacote-frente" d="M40 78h120l-9 54a6 6 0 0 1-6 5H55a6 6 0 0 1-6-5z" />
        <path className="pacote-faixa" d="M62 98h76" />
        <path className="pacote-faixa" d="M70 110h60" />
        <g className="pacote-selo">
          <circle cx="150" cy="76" r="17" />
          <path d="m142 76 6 6 11-12" />
        </g>
      </svg>
    </div>
  );
}

export function ApkgDialog({ deckName, cards, loading, downloadUrl, error, onRetry, onClose }: Props) {
  const [seconds, setSeconds] = useState(0);
  const state = loading ? "loading" : downloadUrl ? "done" : error ? "error" : "loading";

  useEffect(() => {
    if (!loading) return;
    setSeconds(0);
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [loading]);

  return (
    <Dialog title="Arquivo para o Anki" onClose={onClose} className="dialogo-apkg">
      <PackageArt state={state} />

      <div className="apkg-texto" aria-live="polite">
        {state === "loading" && (
          <>
            <strong>Montando o pacote de “{deckName}”</strong>
            <p>
              Baixando as imagens {cards ? `de ${cards} cartas ` : ""}e preparando as notas. Decks grandes podem levar alguns minutos.
            </p>
            <span className="codigo">{seconds}s</span>
          </>
        )}
        {state === "done" && (
          <>
            <strong>Arquivo pronto!</strong>
            <p>No Anki, use Arquivo → Importar e escolha o arquivo baixado. O progresso das cartas que já estavam no deck é mantido.</p>
          </>
        )}
        {state === "error" && (
          <>
            <strong className="apkg-erro">
              <AlertCircle size={17} /> Não deu para gerar o arquivo
            </strong>
            <p>{error}</p>
          </>
        )}
      </div>

      <div className="dialogo-acoes apkg-acoes">
        {state === "done" && (
          <a className="botao" href={downloadUrl} autoFocus>
            <Download size={17} /> Baixar arquivo .apkg
          </a>
        )}
        {state === "error" && (
          <button type="button" onClick={onRetry}>
            <RefreshCcw size={16} /> Tentar de novo
          </button>
        )}
        <button type="button" className="secundario" onClick={onClose}>
          {state === "loading" ? "Continuar em segundo plano" : "Fechar"}
        </button>
      </div>
    </Dialog>
  );
}
