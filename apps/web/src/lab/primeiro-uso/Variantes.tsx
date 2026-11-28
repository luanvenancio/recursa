import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FileCode, FileText, ListOrdered, Upload as UploadIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Upload } from "../../Upload";
import type { PropsImportar } from "../../rotas";

/**
 * PROTÓTIPO (/variant). A fila no primeiro uso, antes de qualquer lote: é o onboarding do
 * produto. Eixo: estrutura — o importar na própria página, três passos com um botão, ou o
 * mínimo com ajuda para achar os arquivos. O app mostra isto no lugar da fila com ?__primeiro (o modal usa ?__variant).
 */
const GRUPOS = [
  {
    titulo: "Estrutura",
    variantes: [
      { id: "na-pagina", nome: "Importar na página" },
      { id: "passos", nome: "Três passos" },
      { id: "minimo", nome: "Mínimo com ajuda" },
    ],
  },
] as const;
const TODAS = GRUPOS.flatMap((g) => g.variantes.map((v) => v.id as string));

type P = { importar: PropsImportar; onImportar: () => void };

/** Duas linhas: de onde sai cada arquivo. */
function OndeEncontro() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="link" size="sm" className="text-muted-foreground">
          Onde encontro os arquivos?
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-3 text-corpo">
        <p>
          <span className="font-medium">Lote faturado (.xml):</span> no sistema de faturamento, na
          exportação do lote TISS enviado à operadora.
        </p>
        <p>
          <span className="font-medium">Demonstrativo (.json):</span> no portal da operadora, em
          demonstrativos de pagamento do mesmo mês.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function Titulo({ children, sub }: { children: ReactNode; sub: string }) {
  return (
    <div className="space-y-1 text-center">
      <h2 className="text-destaque font-semibold text-balance">{children}</h2>
      <p className="text-corpo text-pretty text-muted-foreground">{sub}</p>
    </div>
  );
}

// ---------------------------------------------------------------- 1. Importar na página

/** O próprio cartão de importar ocupa a fila vazia: não há botão a achar. */
function VNaPagina({ importar }: P) {
  return (
    <div className="mx-auto max-w-lg space-y-5 py-10">
      <Titulo sub="Envie o lote e o demonstrativo. Mostramos quais glosas valem recorrer e quanto voltam.">
        Importe seu primeiro lote
      </Titulo>
      <div className="-mx-5 flex flex-col">
        <Upload {...importar} embutido />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 2. Três passos

const PASSOS = [
  { Icone: FileCode, titulo: "Lote faturado", texto: "O XML TISS que saiu do faturamento." },
  { Icone: FileText, titulo: "Demonstrativo", texto: "O que a operadora pagou, do portal." },
  { Icone: ListOrdered, titulo: "Fila", texto: "As glosas, pelo que vale recorrer." },
];

function VPassos({ onImportar }: P) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-10">
      <Titulo sub="Dois arquivos do mesmo mês. O resto fica com a gente.">
        Descubra o que a operadora deixou de pagar
      </Titulo>
      <ol className="grid gap-3 sm:grid-cols-3">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="space-y-2 rounded-md border p-3 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="flex size-5 items-center justify-center rounded-full border text-xs tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <p.Icone className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="text-corpo font-medium">{p.titulo}</p>
            <p className="text-xs text-muted-foreground">{p.texto}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-col items-center gap-1">
        <Button onClick={onImportar}>
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          Importar lote
        </Button>
        <OndeEncontro />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 3. Mínimo com ajuda

function VMinimo({ onImportar }: P) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <span className="flex size-10 items-center justify-center rounded-full border bg-muted">
        <UploadIcon className="size-4 text-muted-foreground" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <p className="text-corpo font-medium">Nenhuma glosa ainda</p>
        <p className="text-corpo text-pretty text-muted-foreground">
          Importe um lote com o demonstrativo da operadora para ver o que dá para recuperar.
        </p>
      </div>
      <Button onClick={onImportar}>Importar lote</Button>
      <OndeEncontro />
    </div>
  );
}

// ---------------------------------------------------------------- harness (fora do design system)

export const comVariante = () => new URLSearchParams(window.location.search).has("__primeiro");

const ler = () => {
  const v = new URLSearchParams(window.location.search).get("__primeiro");
  return v && TODAS.includes(v) ? v : (TODAS[0] ?? "");
};

export function PrimeiroUsoVariantes(p: P) {
  const [ativa, setAtiva] = useState(ler);
  const [oculto, setOculto] = useState(false);
  const escolher = (id: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set("__primeiro", id);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
    setAtiva(id);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: atalhos fixos
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable]"))
        return;
      if (document.querySelector('[role="dialog"]')) return;
      const i = TODAS.indexOf(ler());
      if (e.key === "ArrowDown" || e.key === "ArrowRight")
        escolher(TODAS[(i + 1) % TODAS.length] ?? "");
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft")
        escolher(TODAS[(i - 1 + TODAS.length) % TODAS.length] ?? "");
      else if (e.key === "h" || e.key === "H") setOculto((v) => !v);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  return (
    <>
      <style>{estilo}</style>
      {oculto
        ? null
        : createPortal(
            <nav className="variant-picker" aria-label="Variantes">
              {GRUPOS.map((g) => (
                <fieldset
                  key={g.titulo}
                  className="variant-picker-group"
                  aria-labelledby={`variants-${g.titulo}`}
                >
                  <span className="variant-picker-heading" id={`variants-${g.titulo}`}>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      width="12"
                      height="12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 3v4a3 3 0 0 0 3 3h7" />
                      <path d="m10 7 3 3-3 3" />
                    </svg>
                    {g.titulo}
                  </span>
                  {g.variantes.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={v.id === ativa}
                      onClick={() => escolher(v.id)}
                    >
                      {v.nome}
                    </button>
                  ))}
                </fieldset>
              ))}
            </nav>,
            document.body,
          )}
      {ativa === "passos" ? (
        <VPassos {...p} />
      ) : ativa === "minimo" ? (
        <VMinimo {...p} />
      ) : (
        <VNaPagina {...p} />
      )}
    </>
  );
}

const estilo = `
.variant-picker{all:unset;position:fixed;bottom:24px;left:24px;z-index:2147483647;display:flex;flex-direction:column;gap:16px;width:208px;box-sizing:border-box;padding:6px;border-radius:14px;background:rgb(20 20 20/.92);box-shadow:inset 0 0 0 1px rgb(255 255 255/.1);font:13px/1 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none;pointer-events:auto}
.variant-picker-group{all:unset;display:flex;flex-direction:column;gap:2px}
.variant-picker-heading{display:flex;align-items:center;gap:6px;padding:4px 10px 6px;font-size:11px;font-weight:500;color:rgb(255 255 255/.45)}
.variant-picker button{all:unset;padding:8px 10px;border-radius:8px;color:rgb(255 255 255/.6);cursor:pointer;transition:color 200ms ease-out,font-weight 200ms ease-out}
.variant-picker button:hover{color:rgb(255 255 255/.85)}
.variant-picker button[aria-pressed="true"]{background:rgb(255 255 255/.14);color:#fff;font-weight:500}
.variant-picker button:focus-visible{outline:2px solid rgb(255 255 255/.7);outline-offset:2px}`;
