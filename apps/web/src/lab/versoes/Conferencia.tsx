import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { formatarReais } from "../../modelo-fila";
import { Pilula, TituloSecao } from "./comuns";
import type { Pergunta } from "./perguntas";

/**
 * Conferência em perguntas: as que a faturista faria diante dos documentos. Cor só onde pede
 * atenção (pílula âmbar, como o prazo); o que confere é um check cinza, sem frase que repita o
 * "Sim". "Pagou R$ 0,00 de R$ X" não aparece: X é o título da página. Clicar em algo com fonte
 * destaca no texto o que depende dele.
 */
type AoClicar = (fonteId: string | null) => void;

const foco = "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Linha clicável quando há fonte; texto simples quando não há (não finge ser controle). */
function Linha({
  fonteId,
  ativa,
  onCampo,
  realce,
  onRealce,
  className,
  children,
}: {
  fonteId: string | undefined;
  ativa: string[];
  onCampo: AoClicar;
  realce?: string | null | undefined;
  onRealce?: ((id: string | null) => void) | undefined;
  className?: string;
  children: ReactNode;
}) {
  if (fonteId === undefined) return <div className={className}>{children}</div>;
  return (
    <button
      type="button"
      aria-pressed={ativa.includes(fonteId)}
      onClick={() => onCampo(fonteId)}
      onMouseEnter={onRealce ? () => onRealce(fonteId) : undefined}
      onMouseLeave={onRealce ? () => onRealce(null) : undefined}
      onFocus={onRealce ? () => onRealce(fonteId) : undefined}
      onBlur={onRealce ? () => onRealce(null) : undefined}
      data-realce={(onRealce ? realce === fonteId : false) || undefined}
      data-ativo={ativa.includes(fonteId) || undefined}
      className={cn("citavel block w-full text-left", foco, className)}
    >
      {children}
    </button>
  );
}

export function Conferencia({
  perguntas,
  ativa,
  onCampo,
  realce,
  onRealce,
}: {
  perguntas: Pergunta[];
  ativa: string[];
  onCampo: AoClicar;
  /** Com o painel de documentos: fonte sob o mouse, no texto ou no documento ao lado. */
  realce?: string | null | undefined;
  onRealce?: ((id: string | null) => void) | undefined;
}) {
  const zero = formatarReais(0);
  const linhas = perguntas.filter((p) => !(p.id === "pago" && p.resposta.startsWith(zero)));
  return (
    <section aria-labelledby="conferencia" className="space-y-2.5">
      <TituloSecao id="conferencia">Conferência</TituloSecao>
      <ul className="divide-y overflow-hidden rounded-lg border bg-background text-corpo">
        {linhas.map((p) => {
          const atencao = p.marca === "atencao";
          return (
            <li key={p.id}>
              <Linha
                fonteId={p.fonteId}
                ativa={ativa}
                onCampo={onCampo}
                realce={realce}
                onRealce={onRealce}
                className="px-3 py-2.5"
              >
                <span className="flex items-center justify-between gap-4">
                  <span className="font-medium">{p.pergunta}</span>
                  {atencao ? (
                    <Pilula tom="alerta">
                      <span className="sr-only">Atenção: </span>
                      {p.resposta}
                    </Pilula>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1.5">
                      {p.marca === "ok" ? (
                        <>
                          <Check className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          <span className="sr-only">Confere: </span>
                        </>
                      ) : null}
                      {p.resposta}
                    </span>
                  )}
                </span>
                {/* Com "Sim", a frase só repetiria a resposta; fica quando explica um problema
                    ou quando é a própria cláusula citada. */}
                {p.evidencia && (atencao || p.id === "clausula") ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">{p.evidencia}</span>
                ) : null}
              </Linha>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
