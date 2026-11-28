import { Badge } from "@/components/reui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronRight } from "lucide-react";
import type { PagamentoDetalhado } from "../../api";
import { formatarReais, rotuloOperadora } from "../../modelo-fila";
import type { Dinheiro } from "../dinheiro";
import { fatias } from "../dinheiro";
import { Valor, reais } from "./comuns";

/**
 * PROTÓTIPO (/lab/versoes). Resultado e taxa. Pergunta: quem aprova a compra entende em
 * 5 segundos quanto voltou, quanto custou de taxa e quanto fica para a clínica?
 */
export type PropsResultado = {
  d: Dinheiro;
  pagamentos: PagamentoDetalhado[];
  /** Valor glosado de cada item, para mostrar "glosa de R$ X" na lista. */
  valoresIniciais: ReadonlyMap<string, number>;
};

function SemResposta() {
  return (
    <p className="rounded-lg border border-dashed p-4 text-corpo text-muted-foreground">
      Ainda sem respostas das operadoras. Envie um recurso para ver o resultado aqui.
    </p>
  );
}

const pct = (taxa: number) => `${Number((taxa * 100).toFixed(1))}%`;

function Numero({
  rotulo,
  centavos,
  nota,
  tom,
}: {
  rotulo: string;
  centavos: number;
  nota?: string;
  tom?: string;
}) {
  return (
    <div className="flex-1 px-4 py-3">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={`mt-0.5 text-lg font-semibold tracking-tight ${tom ?? ""}`}>
        <Valor centavos={centavos} />
      </dd>
      {nota ? <dd className="text-xs text-muted-foreground">{nota}</dd> : null}
    </div>
  );
}

/** A: faixa compacta com divisórias finas, sempre à vista no topo. */
export function ResultadoA({ d, pagamentos }: PropsResultado) {
  if (pagamentos.length === 0) return <SemResposta />;
  return (
    <section aria-label="Resultado para a clínica">
      <dl className="flex flex-col divide-y rounded-lg border bg-background sm:flex-row sm:divide-x sm:divide-y-0">
        <Numero rotulo="Recuperado" centavos={d.recuperado} tom="text-success-foreground" />
        <Numero rotulo="Taxa de êxito" centavos={d.taxa} nota="só sobre o que a operadora pagou" />
        <Numero rotulo="Fica para a clínica" centavos={d.fica} />
      </dl>
    </section>
  );
}

/** B: painel próprio, com a divisão do que voltou e a frase "só paga se recuperar". */
export function ResultadoB({ d, pagamentos }: PropsResultado) {
  if (pagamentos.length === 0) return <SemResposta />;
  const pagos = pagamentos.filter((p) => p.valorPago > 0).length;
  const negados = pagamentos.length - pagos;
  const parteClinica = d.recuperado > 0 ? (d.fica / d.recuperado) * 100 : 0;
  return (
    <section aria-labelledby="titulo-resultado-b" className="rounded-lg border bg-background p-4">
      <h2 id="titulo-resultado-b" className="text-sm font-semibold">
        Resultado para a clínica
      </h2>
      <p className="mt-0.5 text-corpo text-muted-foreground">
        {pagos} {pagos === 1 ? "recurso pago" : "recursos pagos"}, {negados}{" "}
        {negados === 1 ? "negado" : "negados"}. Só paga se recuperar: recurso negado não gera taxa.
      </p>
      <div
        role="img"
        aria-label={`De ${reais(d.recuperado)} recuperados, ${reais(d.fica)} ficam para a clínica e ${reais(d.taxa)} vão para a taxa`}
        className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="bg-success" style={{ width: `${parteClinica}%` }} />
        <div
          className="bg-primary"
          style={{ width: `${d.recuperado > 0 ? 100 - parteClinica : 0}%` }}
        />
      </div>
      <dl className="mt-3 grid gap-3 text-corpo sm:grid-cols-3">
        <div>
          <dt className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            Fica para a clínica
          </dt>
          <dd className="text-lg font-semibold tracking-tight">
            <Valor centavos={d.fica} />
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Taxa de êxito
          </dt>
          <dd className="text-lg font-semibold tracking-tight">
            <Valor centavos={d.taxa} />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Total recuperado</dt>
          <dd className="text-lg font-semibold tracking-tight">
            <Valor centavos={d.recuperado} />
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** C: lista de respostas; cada linha abre a conta (pago, taxa, fica). */
export function ResultadoC({ d, pagamentos, valoresIniciais }: PropsResultado) {
  if (pagamentos.length === 0) return <SemResposta />;
  return (
    <section aria-labelledby="titulo-resultado-c">
      <h2 id="titulo-resultado-c" className="text-sm font-semibold">
        Respostas das operadoras
      </h2>
      <ul className="mt-2 divide-y rounded-lg border bg-background">
        {[...pagamentos].reverse().map((p) => {
          const glosa = valoresIniciais.get(p.itemId ?? "");
          const pago = p.valorPago > 0;
          return (
            <li key={p.recursoId}>
              <Collapsible className="group/resposta">
                <CollapsibleTrigger className="flex h-10 w-full items-center gap-2 px-3 text-left text-corpo outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                  <ChevronRight
                    className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]/resposta:rotate-90"
                    aria-hidden="true"
                  />
                  <span className="flex-1">
                    {p.operadoraId ? rotuloOperadora(p.operadoraId) : "Operadora"}
                    {glosa !== undefined ? (
                      <span className="text-muted-foreground">
                        , glosa de {formatarReais(glosa)}
                      </span>
                    ) : null}
                  </span>
                  <Badge variant={pago ? "success-light" : "destructive-light"} radius="full">
                    {pago ? `pagou ${formatarReais(p.valorPago)}` : "negou, sem taxa"}
                  </Badge>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  {pago ? (
                    <dl className="mx-3 mb-3 space-y-1 rounded-md bg-muted/60 p-3 text-corpo tabular-nums">
                      <div className="flex justify-between">
                        <dt>Pago pela operadora</dt>
                        <dd>{formatarReais(p.valorPago)}</dd>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <dt>Taxa de êxito ({pct(p.taxaExito)} do pago)</dt>
                        <dd>− {formatarReais(p.taxaRegistrada)}</dd>
                      </div>
                      <div className="flex justify-between border-t pt-1 font-semibold">
                        <dt>Fica para a clínica</dt>
                        <dd>{formatarReais(p.valorPago - p.taxaRegistrada)}</dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mx-3 mb-3 rounded-md bg-muted/60 p-3 text-corpo text-muted-foreground">
                      Nada foi pago, então não há taxa de êxito.
                    </p>
                  )}
                </CollapsibleContent>
              </Collapsible>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-corpo text-muted-foreground">
        No total: recuperado <span className="tabular-nums">{reais(d.recuperado)}</span>, taxa{" "}
        <span className="tabular-nums">{reais(d.taxa)}</span>, ficam{" "}
        <span className="font-medium tabular-nums text-foreground">{reais(d.fica)}</span> para a
        clínica.
      </p>
    </section>
  );
}

export const RESULTADOS = {
  a: { nome: "Faixa", Comp: ResultadoA },
  b: { nome: "Painel", Comp: ResultadoB },
  c: { nome: "Linha expansível", Comp: ResultadoC },
} as const;

/** Panorama do dinheiro das glosas: recuperado, ainda em jogo e perdido. É do gestor, não da faturista. */
export function Panorama({ d }: { d: Dinheiro }) {
  const partes = fatias(d);
  const itens = [
    {
      rotulo: "Recuperado",
      centavos: d.recuperado,
      cor: "bg-success",
      dica: "Pago pela operadora após recurso",
    },
    {
      rotulo: "Ainda em jogo",
      centavos: d.emJogo,
      cor: "bg-primary",
      dica: "Glosas ainda no prazo, sem recurso",
    },
    {
      rotulo: "Perdido",
      centavos: d.perdido,
      cor: "bg-destructive",
      dica: "Prazo de recurso vencido, negado ou pago a menos",
    },
  ];
  return (
    <section aria-label="Onde está o dinheiro das glosas">
      <div
        role="img"
        aria-label={`Recuperado ${reais(d.recuperado)}, em jogo ${reais(d.emJogo)}, perdido ${reais(d.perdido)}`}
        className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        <div className="bg-success" style={{ width: `${partes.recuperado}%` }} />
        <div className="bg-primary" style={{ width: `${partes.emJogo}%` }} />
        <div className="bg-destructive" style={{ width: `${partes.perdido}%` }} />
      </div>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
        {itens.map((i) => (
          <div key={i.rotulo} className="flex items-center gap-1.5" title={i.dica}>
            <span className={`size-1.5 rounded-full ${i.cor}`} aria-hidden="true" />
            <dt>{i.rotulo}</dt>
            <dd className="font-medium tabular-nums text-foreground">{reais(i.centavos)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
