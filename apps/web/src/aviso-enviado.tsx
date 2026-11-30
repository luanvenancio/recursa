import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { toast } from "sonner";
import type { ItemFila } from "./api";
import { Moeda } from "./lab/versoes/comuns";
import { LogoOperadora, nomeOperadora } from "./operadoras";

/** A glosa que acabou de sair, para o aviso de envio. */
export type Enviado = Pick<ItemFila, "itemId" | "operadoraId" | "guiaNumero" | "valorGlosado">;

/**
 * Toast "Recurso enviado": confirma o que saiu enquanto a próxima glosa já abre (ou a fila,
 * depois da última). Não pede nada e não traz o resultado da operadora: isso é de Pagamentos.
 *
 * No Sonner: entrada, saída, pilha, pausa no hover/foco e com a aba
 * escondida são dele. O `<Toaster>` mora no Shell (telas.tsx), então o toast segue vivo ao
 * trocar de página (enviar a última glosa volta para a fila).
 *
 * Coreografia (docs/plans/005): cartão, logo e texto entram juntos, levados pelo Sonner; o logo não
 * se mexe sozinho. O distintivo verde só cresce do canto do logo depois que o cartão assentou
 * (`.toast-selo`, 240ms de atraso) e o traço do check se desenha por último (`.toast-traco`).
 */
function AvisoEnviado({ id, enviado }: { id: string | number; enviado: Enviado }) {
  const guia = enviado.guiaNumero.split("-").at(-1) ?? enviado.guiaNumero;
  return (
    <div className="flex w-[356px] items-center gap-3 rounded-lg border bg-popover py-2.5 pr-2 pl-3 font-sans text-corpo text-popover-foreground shadow-md">
      <span className="relative shrink-0">
        <LogoOperadora id={enviado.operadoraId} className="size-8 rounded-md" />
        <span className="toast-selo absolute -right-1 -bottom-1 flex size-4 origin-top-left items-center justify-center rounded-full bg-success text-white ring-2 ring-popover">
          <svg viewBox="0 0 24 24" className="size-2.5" fill="none" aria-hidden="true">
            <path
              className="toast-traco"
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Recurso enviado</span>
        <span className="block truncate text-xs text-muted-foreground tabular-nums">
          {nomeOperadora(enviado.operadoraId)} · Guia {guia} ·{" "}
          <Moeda centavos={enviado.valorGlosado} />
        </span>
      </span>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Fechar aviso"
        className="self-start text-muted-foreground"
        onClick={() => toast.dismiss(id)}
      >
        <X />
      </Button>
    </div>
  );
}

/** Publica o toast. O `id` é a glosa: o mesmo envio nunca aparece duas vezes. */
export function avisarEnviado(e: Enviado) {
  toast.custom((id) => <AvisoEnviado id={id} enviado={e} />, { id: e.itemId, duration: 6000 });
}
