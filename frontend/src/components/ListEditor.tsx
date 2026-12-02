import { AlertTriangle, Eraser, FileUp, ListChecks, Undo2 } from "lucide-react";
import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type DragEvent } from "react";
import { hasDifferentName } from "../lib/cards";
import { nameKey, organizeList, parseLine, parseList, repeatedNames, splitLines } from "../lib/cardList";
import type { DeckPreviewResponse } from "../types/api";

type Mark = "ok" | "nova" | "atencao" | "erro";
const MARK_TEXT: Record<Mark, string> = {
  ok: "Carta já estava no banco",
  nova: "Carta buscada no Scryfall",
  atencao: "Carta encontrada com nome diferente do digitado",
  erro: "Carta não encontrada",
};

type Props = {
  value: string;
  preview: DeckPreviewResponse | null;
  disabled: boolean;
  error?: string;
  placeholder: string;
  canUndo: boolean;
  onChange: (value: string) => void;
  onOrganize: (value: string) => void;
  onUndo: () => void;
  onFileError: (message: string) => void;
};

export type ListEditorHandle = { goToLine: (index: number) => void; focus: () => void };

export const ListEditor = forwardRef<ListEditorHandle, Props>(function ListEditor(props, handle) {
  const { value, preview, disabled, error, placeholder } = props;
  const area = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const lines = useMemo(() => splitLines(value), [value]);
  const parsed = useMemo(() => parseList(value), [value]);
  const repeated = useMemo(() => repeatedNames(parsed), [parsed]);
  const total = parsed.reduce((sum, line) => sum + line.quantity, 0);
  const organized = useMemo(() => organizeList(value), [value]);
  const canOrganize = Boolean(value.trim()) && organized !== value.trim() && organized.length > 0;

  // As marcas seguem o nome da carta, e nao o numero da linha: continuam certas depois de editar.
  const marks = useMemo(() => {
    const map = new Map<string, Mark>();
    for (const item of preview?.cards || []) {
      map.set(nameKey(item.originalInputName), hasDifferentName(item) ? "atencao" : item.resolutionSource === "scryfall" ? "nova" : "ok");
    }
    for (const item of preview?.errors || []) map.set(nameKey(item.name), "erro");
    return map;
  }, [preview]);

  useImperativeHandle(handle, () => ({
    focus: () => area.current?.focus(),
    goToLine: (index) => {
      const element = area.current;
      if (!element) return;
      const start = lines.slice(0, index).reduce((sum, line) => sum + line.length + 1, 0);
      element.focus();
      element.setSelectionRange(start, start + (lines[index]?.length || 0));
      element.scrollTop = Math.max(0, index * 22 - element.clientHeight / 2);
      syncScroll();
    },
  }));

  function syncScroll() {
    if (layer.current && area.current) layer.current.style.transform = `translateY(${-area.current.scrollTop}px)`;
  }

  async function readFile(chosen: File | undefined) {
    if (!chosen) return;
    if (chosen.size > 500_000 || !/\.(txt|dec|csv|md)$|^$/i.test(chosen.name.includes(".") ? chosen.name : "")) {
      props.onFileError("Use um arquivo de texto (.txt) com uma carta por linha.");
      return;
    }
    props.onChange((await chosen.text()).replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim());
  }

  function onDrop(event: DragEvent) {
    setDragging(false);
    const dropped = event.dataTransfer.files[0];
    if (!dropped) return;
    event.preventDefault();
    if (!disabled) void readFile(dropped);
  }

  return (
    <div className="editor">
      <div className="editor-topo">
        <label htmlFor="lista-cartas">Lista de cartas</label>
        <span className="codigo" aria-live="polite">
          {parsed.length} {parsed.length === 1 ? "linha" : "linhas"} · {total} {total === 1 ? "carta" : "cartas"}
        </span>
      </div>

      <div
        className={`editor-caixa${error ? " com-erro" : ""}${dragging ? " arrastando" : ""}${disabled ? " desativada" : ""}`}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <div className="editor-linhas" aria-hidden="true">
          <div ref={layer}>
            {lines.map((raw, index) => {
              const line = parseLine(raw, index);
              const mark = line ? marks.get(nameKey(line.name)) : undefined;
              const isRepeated = line ? repeated.has(nameKey(line.name)) : false;
              return (
                <div key={index} className={`editor-linha ${mark ? `marca-${mark}` : ""}`}>
                  <span title={mark ? MARK_TEXT[mark] : undefined}>{index + 1}</span>
                  {mark && <i />}
                  {isRepeated && <b>repetida</b>}
                </div>
              );
            })}
          </div>
        </div>
        <textarea
          id="lista-cartas"
          ref={area}
          value={value}
          wrap="off"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          onScroll={syncScroll}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby="lista-ajuda"
        />
        {dragging && <div className="editor-soltar">Solte o arquivo de texto aqui</div>}
      </div>

      <div className="editor-pe" id="lista-ajuda">
        {error ? (
          <span className="campo-erro">
            <AlertTriangle size={14} /> {error}
          </span>
        ) : (
          <span className="sutil">Uma carta por linha: quantidade e nome.</span>
        )}
      </div>

      <div className="editor-ferramentas">
        <button type="button" className="texto" onClick={() => props.onOrganize(organized)} disabled={disabled || !canOrganize} title="Soma as repetidas e tira códigos de edição, “x” e títulos de seção">
          <ListChecks size={15} /> Organizar lista
        </button>
        {props.canUndo && (
          <button type="button" className="texto" onClick={props.onUndo} disabled={disabled}>
            <Undo2 size={15} /> Desfazer
          </button>
        )}
        <button type="button" className="texto" onClick={() => file.current?.click()} disabled={disabled}>
          <FileUp size={15} /> Abrir .txt
        </button>
        <button type="button" className="texto" onClick={() => props.onOrganize("")} disabled={disabled || !value}>
          <Eraser size={15} /> Limpar
        </button>
        <input
          ref={file}
          type="file"
          accept=".txt,.dec,.csv,.md,text/plain"
          hidden
          aria-label="Arquivo de texto com a lista"
          onChange={(event) => {
            void readFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
});
