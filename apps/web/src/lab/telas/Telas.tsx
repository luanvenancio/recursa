import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { App } from "../../App";
import { Rolagem } from "../../telas";
import { Picker, type Variante, useVariante } from "../importar/comum";
import { TelaLotes } from "./Lotes";

/**
 * PROTÓTIPO (/lab/telas). Duas telas novas da sidebar, Lotes e Qualidade, cada uma em três
 * estruturas diferentes. Lotes usa a fila real agrupada por lote, mais dois lotes recusados
 * inventados (a API ainda não guarda lotes recusados). Qualidade usa os números de
 * `bun run scripts/medir-precisao.ts` copiados à mão. Troque com o seletor ou as teclas 1, 2, 3.
 */
const V_QUALIDADE: Variante[] = [
  { id: "tabela", nome: "Tabela" },
  { id: "placar", nome: "Placar" },
  { id: "prova", nome: "Prova" },
];

// ───────────────────────── dados ─────────────────────────

type Medicao = {
  grupo: "Validação" | "Conciliação";
  nome: string;
  explica: string;
  tp: number;
  fp: number;
  fn: number;
};
const MEDICOES: Medicao[] = [
  {
    grupo: "Validação",
    nome: "Schema XSD 4.03.00",
    explica: "Lote fora do padrão da ANS",
    tp: 12,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Validação",
    nome: "Contrato (lote)",
    explica: "Lote recusado por regra do contrato",
    tp: 11,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Validação",
    nome: "Contrato (violação)",
    explica: "Qual regra foi violada",
    tp: 12,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Conciliação",
    nome: "Pago integral",
    explica: "Item pago como faturado",
    tp: 1107,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Conciliação",
    nome: "Pago parcial",
    explica: "Item pago com glosa parcial",
    tp: 327,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Conciliação",
    nome: "Glosado integral",
    explica: "Item glosado por inteiro",
    tp: 550,
    fp: 0,
    fn: 0,
  },
  {
    grupo: "Conciliação",
    nome: "Não encontrado",
    explica: "Linha do demonstrativo sem guia",
    tp: 226,
    fp: 0,
    fn: 0,
  },
];
const SEEDS = 5;
const precisao = (m: Medicao) => (m.tp + m.fp === 0 ? 1 : m.tp / (m.tp + m.fp));
const recall = (m: Medicao) => (m.tp + m.fn === 0 ? 1 : m.tp / (m.tp + m.fn));
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
const n = (x: number) => x.toLocaleString("pt-BR");

// ───────────────────────── comuns ─────────────────────────

export function Titulo({ titulo, sub, acao }: { titulo: string; sub: string; acao?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div>
        <h1 className="text-destaque font-semibold">{titulo}</h1>
        <p className="text-corpo text-muted-foreground">{sub}</p>
      </div>
      {acao}
    </header>
  );
}

// ───────────────────────── Qualidade ─────────────────────────

const SUB_QUALIDADE = `Erros injetados de propósito nos dados sintéticos (${SEEDS} seeds) e quantos o sistema pegou.`;

function QualidadeTabela() {
  return (
    <>
      <Titulo titulo="Qualidade" sub={SUB_QUALIDADE} />
      <div className="rounded-lg border">
        <Table className="text-corpo">
          <TableHeader>
            <TableRow>
              <TableHead>Medição</TableHead>
              <TableHead className="text-right">Precisão</TableHead>
              <TableHead className="text-right">Recall</TableHead>
              <TableHead className="text-right">Acertos</TableHead>
              <TableHead className="text-right">Falsos alarmes</TableHead>
              <TableHead className="text-right">Deixou passar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {MEDICOES.map((m) => (
              <TableRow key={m.nome}>
                <TableCell>
                  <span className="text-muted-foreground">{m.grupo} · </span>
                  {m.nome}
                </TableCell>
                <TableCell className="text-right tabular-nums">{pct(precisao(m))}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(recall(m))}</TableCell>
                <TableCell className="text-right tabular-nums">{n(m.tp)}</TableCell>
                <TableCell className="text-right tabular-nums">{n(m.fp)}</TableCell>
                <TableCell className="text-right tabular-nums">{n(m.fn)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Reproduza com <code className="font-mono">bun run scripts/medir-precisao.ts</code>.
      </p>
    </>
  );
}

function QualidadePlacar() {
  const grupo = (g: Medicao["grupo"]) => MEDICOES.filter((m) => m.grupo === g);
  const total = (ms: Medicao[]) => ms.reduce((s, m) => s + m.tp + m.fn, 0);
  const pegos = (ms: Medicao[]) => ms.reduce((s, m) => s + m.tp, 0);
  const conc = grupo("Conciliação");
  return (
    <>
      <Titulo titulo="Qualidade" sub={SUB_QUALIDADE} />
      <div className="grid gap-4 md:grid-cols-2">
        {(["Validação", "Conciliação"] as const).map((g) => {
          const ms = grupo(g);
          return (
            <section key={g} className="rounded-lg border p-5">
              <h2 className="text-xs text-muted-foreground">{g}</h2>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {pct(pegos(ms) / total(ms))}
              </p>
              <p className="text-corpo text-muted-foreground">
                {n(pegos(ms))} de {n(total(ms))}{" "}
                {g === "Validação" ? "erros injetados pegos" : "itens classificados certo"}, nenhum
                falso alarme.
              </p>
            </section>
          );
        })}
      </div>
      <section className="space-y-2">
        <h2 className="text-corpo font-semibold">Como os itens foram classificados</h2>
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
          {conc.map((m, i) => (
            <div
              key={m.nome}
              className={["bg-success", "bg-primary", "bg-destructive", "bg-muted-foreground"][i]}
              style={{ width: `${(m.tp / total(conc)) * 100}%` }}
            />
          ))}
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
          {conc.map((m, i) => (
            <div key={m.nome} className="flex items-center gap-1.5">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  ["bg-success", "bg-primary", "bg-destructive", "bg-muted-foreground"][i],
                )}
                aria-hidden="true"
              />
              <dt>{m.nome}</dt>
              <dd className="font-medium tabular-nums text-foreground">{n(m.tp)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

function QualidadeProva() {
  return (
    <>
      <Titulo titulo="Qualidade" sub="O sistema é medido, não só demonstrado." />
      <ol className="space-y-3">
        {MEDICOES.map((m) => (
          <li key={m.nome} className="flex items-start gap-3 rounded-lg border p-4">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-success/15 text-success-foreground">
              <Check className="size-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-corpo font-medium">
                {m.explica}: {n(m.tp)} de {n(m.tp + m.fn)}{" "}
                {m.grupo === "Validação" ? "pegos" : "certos"}
              </p>
              <p className="text-xs text-muted-foreground">
                {m.grupo} · {m.nome} · precisão {pct(precisao(m))}, recall {pct(recall(m))}
                {m.fp === 0 ? " · nenhum falso alarme" : ` · ${m.fp} falsos alarmes`}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        {SEEDS} seeds do gerador sintético, gabarito em docs/data/synthetic.md.
      </p>
    </>
  );
}

function TelaQualidade() {
  const [v, escolher] = useVariante(V_QUALIDADE);
  return (
    <Rolagem>
      {v === "placar" ? (
        <QualidadePlacar />
      ) : v === "prova" ? (
        <QualidadeProva />
      ) : (
        <QualidadeTabela />
      )}
      <Picker variantes={V_QUALIDADE} ativa={v} onEscolher={escolher} />
    </Rolagem>
  );
}

export function LabTelas() {
  return (
    <App
      basepath="/lab/telas"
      paginas={{ lotes: () => <TelaLotes />, qualidade: () => <TelaQualidade /> }}
    />
  );
}
