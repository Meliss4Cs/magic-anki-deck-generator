import { AlertTriangle, Check, Loader2 } from "lucide-react";

export type Step = { label: string; detail: string; state: "done" | "current" | "waiting" | "error" | "busy" };

const STATE_TEXT: Record<Step["state"], string> = {
  done: "concluída",
  current: "etapa atual",
  waiting: "aguardando",
  error: "com erro",
  busy: "em andamento",
};

export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="etapas" aria-label="Etapas do fluxo">
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={`etapa etapa-${step.state}`}
          aria-current={step.state === "current" || step.state === "error" || step.state === "busy" ? "step" : undefined}
        >
          <span className="etapa-marca" aria-hidden="true">
            {step.state === "done" ? (
              <Check size={14} strokeWidth={2.6} />
            ) : step.state === "error" ? (
              <AlertTriangle size={13} />
            ) : step.state === "busy" ? (
              <Loader2 className="spin" size={14} />
            ) : (
              index + 1
            )}
          </span>
          <span className="etapa-texto">
            <strong>{step.label}</strong>
            <span>{step.detail}</span>
          </span>
          <span className="so-leitor">({STATE_TEXT[step.state]})</span>
        </li>
      ))}
    </ol>
  );
}
