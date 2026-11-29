import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import type { Marca, Pergunta } from "./perguntas";

/**
 * Conferência em perguntas: as que a faturista faria diante dos documentos, cada uma com a
 * resposta e o que a sustenta. Cor só onde pede atenção (âmbar); o que está certo é um check
 * quieto. Clicar em algo com fonte destaca no texto o que depende dele.
 */
type AoClicar = (fonteId: string | null) => void;

const foco = "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function Sinal({ marca }: { marca: Marca | "neutro" | undefined }) {
  if (marca === "ok") {
    return (
      <>
        <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />
        <span className="sr-only">Confere: </span>
      </>
    );
  }
  if (marca === "atencao") {
    return (
      <>
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-warning" />
        <span className="sr-only">Atenção: </span>
      </>
    );
  }
  return null;
}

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
  /** Protótipo (/lab): fonte sob o mouse, no texto ou no documento ao lado. */
  realce?: string | null | undefined;
  onRealce?: ((id: string | null) => void) | undefined;
}) {
  return (
    <section aria-labelledby="conferencia" className="space-y-2.5">
      <h2 id="conferencia" className="text-corpo font-medium text-muted-foreground">
        Conferência
      </h2>
      <ul className="divide-y overflow-hidden rounded-lg border bg-background text-corpo">
        {perguntas.map((p) => (
          <li key={p.id}>
            <Linha
              fonteId={p.fonteId}
              ativa={ativa}
              onCampo={onCampo}
              realce={realce}
              onRealce={onRealce}
              className="px-3 py-2.5"
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-medium">{p.pergunta}</span>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-baseline gap-1.5 text-right",
                    p.marca === "atencao" && "font-medium text-warning-foreground",
                  )}
                >
                  <span className="self-center">
                    <Sinal marca={p.marca} />
                  </span>
                  {p.resposta}
                </span>
              </span>
              {p.evidencia ? (
                <span className="mt-0.5 block text-xs text-muted-foreground">{p.evidencia}</span>
              ) : null}
            </Linha>
          </li>
        ))}
      </ul>
    </section>
  );
}
