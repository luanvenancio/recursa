import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import type { ItemFila } from "../../api";
import { formatarReais, rotuloOperadora } from "../../modelo-fila";
import type { Dinheiro } from "../dinheiro";
import { Valor, prazoTexto } from "./comuns";
import { JANELA_URGENTE_DIAS, estimativa, vencendo } from "./regras";

/**
 * PROTÓTIPO (/lab/versoes). Topo da tela da faturista. Pergunta: o número que abre faz agir
 * e continua honesto? Só entra o que a faturista usa para decidir o que fazer agora; o
 * panorama do dinheiro (recuperado, em jogo, perdido) é do gestor e fica em "Pagamentos".
 */
export type PropsTopo = {
  d: Dinheiro;
  ativa: ItemFila[];
  onAbrir: (i: ItemFila) => void;
};

/** Frase do título: o prazo é fato do contrato, então vem primeiro. */
function Titulo({ ativa }: { ativa: ItemFila[] }) {
  const v = vencendo(ativa);
  if (ativa.length === 0) return <>Todas as glosas dentro do prazo já foram tratadas</>;
  if (v.itens === 0) {
    const menor = Math.min(...ativa.map((i) => i.diasRestantes));
    return (
      <>
        Nenhuma glosa vence nos próximos {JANELA_URGENTE_DIAS} dias; a próxima, em {menor}
      </>
    );
  }
  return (
    <>
      <Valor centavos={v.valor} /> em glosas vencem em {JANELA_URGENTE_DIAS} dias
    </>
  );
}

function Comece({ d, onAbrir }: { d: Dinheiro; onAbrir: PropsTopo["onAbrir"] }) {
  const p = d.proxima;
  if (!p) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted-foreground">
      <span>
        Comece pela glosa de {formatarReais(p.valorGlosado)} da {rotuloOperadora(p.operadoraId)},
        que {prazoTexto(p.diasRestantes)}.
      </span>
      <Button size="xs" onClick={() => onAbrir(p)}>
        Recorrer agora
        <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}

const h1 = "text-xl font-semibold tracking-tight";

function Celula({
  rotulo,
  valor,
  nota,
}: {
  rotulo: string;
  valor: number;
  nota: string;
}) {
  return (
    <div className="flex-1 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 text-lg font-semibold tracking-tight">
        <Valor centavos={valor} />
      </dd>
      <dd className="text-xs text-muted-foreground">{nota}</dd>
    </div>
  );
}

/** O prazo no título e duas células que não repetem o título: o que está em aberto e a estimativa (a versão C, aprovada). */
export function Topo({ d, ativa, onAbrir }: PropsTopo) {
  return (
    <section aria-labelledby="titulo-topo">
      <h1 id="titulo-topo" className={h1}>
        <Titulo ativa={ativa} />
      </h1>
      <Comece d={d} onAbrir={onAbrir} />
      <dl className="mt-4 flex max-w-xl flex-col divide-y rounded-lg border bg-background sm:flex-row sm:divide-x sm:divide-y-0">
        <Celula
          rotulo="Em aberto"
          valor={d.emJogo}
          nota={`${ativa.length} ${ativa.length === 1 ? "glosa" : "glosas"} dentro do prazo`}
        />
        <Celula
          rotulo="Estimativa de recuperação"
          valor={estimativa(ativa)}
          nota="estimativa, não garantia"
        />
      </dl>
    </section>
  );
}
