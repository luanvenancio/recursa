import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
} from "@/components/reui/data-grid/data-grid";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable, DataGridTableRowExpand } from "@/components/reui/data-grid/data-grid-table";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import {
  type ColumnDef,
  type SortingState,
  createColumnHelper,
  useTable,
} from "@tanstack/react-table";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Banknote,
  CalendarDays,
  FileText,
  Hash,
  Percent,
  RotateCw,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { PagamentoDetalhado } from "./api";
import { useDados } from "./dados";
import { motivoDe } from "./lab/motivos";
import { Moeda } from "./lab/versoes/comuns";
import { formatarReais } from "./modelo-fila";
import {
  type GrupoOperadora,
  type Movimento,
  type Totais,
  diaCurto,
  doMes,
  mesesComPagamento,
  movimentos,
  nomeDoMes,
  percentual,
  porOperadora,
  totais,
} from "./modelo-pagamentos";
import { OperadoraRotulo, nomeOperadora } from "./operadoras";

/** /pagamentos: carregando (skeleton), erro, vazio ou o extrato. Estados de página, sem borda. */
export function PaginaPagamentos() {
  const { fila, pagamentos, erro, carregar } = useDados();
  let conteudo: ReactNode;
  if (erro)
    conteudo = (
      <Empty role="alert" className="min-h-[60vh]">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </EmptyMedia>
          <EmptyTitle>Não deu para carregar os pagamentos</EmptyTitle>
          <EmptyDescription>{erro}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" size="sm" onClick={() => void carregar()}>
            <RotateCw data-icon="inline-start" aria-hidden="true" />
            Tentar de novo
          </Button>
        </EmptyContent>
      </Empty>
    );
  else if (!fila) conteudo = <EsqueletoPagamentos />;
  else if (pagamentos.length === 0)
    conteudo = (
      <Empty className="min-h-[60vh]">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Wallet />
          </EmptyMedia>
          <EmptyTitle>Nenhum recurso enviado ainda</EmptyTitle>
          <EmptyDescription>
            O que a operadora pagar em cada recurso aparece aqui, já sem a taxa de êxito.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" size="sm" asChild>
            <Link to="/glosas">Ir para as glosas</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  else conteudo = <ExtratoPagamentos pagamentos={pagamentos} />;
  return (
    <ScrollArea
      className="min-h-0 flex-1"
      viewportProps={{ "data-scroll-restoration-id": "conteudo" }}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-6">{conteudo}</div>
    </ScrollArea>
  );
}

/** A forma da tela enquanto carrega: título, período e a tabela com dois grupos. */
function EsqueletoPagamentos() {
  return (
    <output aria-label="Carregando os pagamentos" className="block space-y-8">
      <div className="flex items-end justify-between gap-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-12 w-64" />
        </div>
        <Skeleton className="h-9 w-44" />
      </div>
      <div className="overflow-hidden rounded-lg border">
        <div className="h-9 border-b" />
        {[
          ["g1", ["a", "b", "c"]],
          ["g2", ["d", "e"]],
        ].map(([g, linhas]) => (
          <div key={g as string}>
            <div className="flex h-8 items-center justify-between border-b bg-muted/30 px-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-72" />
            </div>
            {(linhas as string[]).map((i) => (
              <div key={i} className="flex h-8 items-center gap-6 border-b px-3 last:border-0">
                <Skeleton className="h-3.5 w-12" />
                <Skeleton className="h-3.5 flex-1" />
                <Skeleton className="h-3.5 w-64" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </output>
  );
}

/**
 * Pagamentos: "quanto ficou para a clínica, de qual operadora, de quais guias e quando?".
 * Primitivo: o movimento {guia, motivo, operadora, pago em, recuperado, taxa}; ficou =
 * recuperado − taxa; a linha da operadora é a soma dos seus. Sem ações: negado não tem
 * próximo passo nem taxa, então é "não pago", em texto neutro.
 */
export function ExtratoPagamentos({ pagamentos }: { pagamentos: readonly PagamentoDetalhado[] }) {
  const todos = movimentos(pagamentos);
  const meses = mesesComPagamento(todos);
  const [mes, setMes] = useState(meses[0] ?? "todos");
  const vis = doMes(todos, meses.includes(mes) ? mes : "todos");
  const t = totais(vis);

  const periodo =
    meses.length > 0 ? (
      <Select value={mes} onValueChange={(v) => setMes(String(v))}>
        <SelectTrigger aria-label="Período" className="w-fit min-w-44">
          <SelectValue>{mes === "todos" ? "Todo o período" : nomeDoMes(mes)}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          {meses.map((ym) => (
            <SelectItem key={ym} value={ym}>
              {nomeDoMes(ym)}
            </SelectItem>
          ))}
          <SelectItem value="todos">Todo o período</SelectItem>
        </SelectContent>
      </Select>
    ) : null;

  return (
    <section aria-label="Pagamentos" className="space-y-8">
      <header className="flex items-end justify-between gap-6">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Ficou para a clínica</p>
          <p className="font-semibold text-5xl tabular-nums">{formatarReais(t.ficou)}</p>
        </div>
        {periodo}
      </header>
      <TabelaExtrato movs={vis} totais={t} />
    </section>
  );
}

// ------------------------------------------------ tabela: o mesmo padrão da de Glosas

type Linha =
  | (GrupoOperadora & { tipo: "grupo"; id: string; subRows: Linha[] })
  | (Movimento & { tipo: "mov"; id: string; subRows?: undefined });

const linhas = (m: readonly Movimento[]): Linha[] =>
  porOperadora(m).map((g) => ({
    ...g,
    tipo: "grupo",
    id: `op:${g.operadoraId}`,
    subRows: g.movimentos.map((x) => ({ ...x, tipo: "mov", id: x.recursoId })),
  }));

type Ordenavel = {
  getIsSorted: () => false | "asc" | "desc";
  getToggleSortingHandler: () => ((e: unknown) => void) | undefined;
};

/**
 * Cabeçalho como o de Glosas: ícone + rótulo, e o próprio cabeçalho ordena (clique:
 * crescente, decrescente, volta). A seta só aparece na coluna ordenada ou ao passar o mouse.
 * Na árvore, a ordem vale nos dois níveis: operadoras entre si e guias dentro de cada uma.
 */
function Cab({
  icone: Icone,
  children,
  dica,
  direita,
  column,
}: {
  icone: typeof FileText;
  children: string;
  dica?: string;
  direita?: boolean;
  column: Ordenavel;
}) {
  const ordem = column.getIsSorted();
  const Seta = ordem === "asc" ? ArrowUp : ordem === "desc" ? ArrowDown : ArrowUpDown;
  const botao = (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      aria-label={`Ordenar por ${children}`}
      className={cn(
        "group/cab -mx-1.5 flex min-w-0 items-center gap-1.5 rounded-sm px-1.5 py-1 text-xs font-medium outline-none transition-colors hover:bg-muted/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        ordem ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <Icone className="size-3.5 shrink-0" aria-hidden="true" />
      <span
        className={cn(
          "truncate",
          dica && "underline decoration-dotted decoration-muted-foreground/60 underline-offset-4",
        )}
      >
        {children}
      </span>
      <Seta
        aria-hidden="true"
        className={cn(
          "size-3 shrink-0 transition-opacity",
          ordem ? "opacity-100" : "opacity-0 group-hover/cab:opacity-60",
        )}
      />
    </button>
  );
  return (
    <span className={cn("flex min-w-0 items-center", direita && "justify-end")}>
      {dica ? (
        <Tooltip>
          <TooltipTrigger asChild>{botao}</TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-56">
            {dica}
          </TooltipContent>
        </Tooltip>
      ) : (
        botao
      )}
    </span>
  );
}

const col = createColumnHelper<typeof dataGridFeatures, Linha>();
const celula = "px-3 py-0 h-8 text-corpo overflow-hidden";
const direita = "text-right tabular-nums";
const nada = <span className="text-muted-foreground">—</span>;
const pago = (l: Linha) => l.tipo === "grupo" || l.recuperado > 0;

// biome-ignore lint/suspicious/noExplicitAny: colunas com tipos de valor diferentes
const COLUNAS: ColumnDef<typeof dataGridFeatures, Linha, any>[] = [
  col.accessor((l) => (l.tipo === "grupo" ? nomeOperadora(l.operadoraId) : l.guia), {
    id: "guia",
    header: ({ column }) => (
      <Cab column={column} icone={Hash}>
        Guia
      </Cab>
    ),
    // Na linha da operadora, o nome atravessa a coluna Motivo (vazia nela), como a faixa
    // do corte em Glosas.
    cell: ({ row }) => {
      const l = row.original;
      if (l.tipo === "grupo")
        return (
          <span className="inline-flex w-max items-center gap-1 whitespace-nowrap font-medium [&_.truncate]:overflow-visible">
            <DataGridTableRowExpand row={row} indent={0} />
            <OperadoraRotulo id={l.operadoraId} />
          </span>
        );
      return <span className="ps-7 tabular-nums">{l.guia}</span>;
    },
    size: 120,
    minSize: 104,
    meta: { headerTitle: "Guia", cellClassName: celula },
  }),
  col.accessor(
    (l) =>
      l.tipo === "mov" && l.codigoGlosa
        ? motivoDe({
            codigoGlosa: l.codigoGlosa,
            ...(l.motivoGlosa ? { motivoGlosa: l.motivoGlosa } : {}),
          })
        : "",
    {
      id: "motivo",
      header: ({ column }) => (
        <Cab column={column} icone={FileText}>
          Motivo da glosa
        </Cab>
      ),
      cell: ({ getValue }) => (
        <span className="block truncate" title={getValue()}>
          {getValue()}
        </span>
      ),
      size: 280,
      minSize: 180,
      meta: { headerTitle: "Motivo da glosa", cellClassName: celula, fillWidth: true },
    },
  ),
  col.accessor((l) => (l.tipo === "mov" ? l.pagoEm : ""), {
    id: "pagoEm",
    header: ({ column }) => (
      <Cab column={column} icone={CalendarDays}>
        Pago em
      </Cab>
    ),
    cell: ({ row }) => {
      const l = row.original;
      if (l.tipo === "grupo") return null;
      return l.recuperado > 0 && l.pagoEm ? (
        <span className="tabular-nums">{diaCurto(l.pagoEm)}</span>
      ) : (
        nada
      );
    },
    size: 112,
    minSize: 100,
    meta: { headerTitle: "Pago em", cellClassName: celula },
  }),
  col.accessor("recuperado", {
    header: ({ column }) => (
      <Cab
        column={column}
        icone={Banknote}
        direita
        dica="O que a operadora pagou depois do recurso."
      >
        Recuperado
      </Cab>
    ),
    cell: ({ row }) =>
      pago(row.original) ? (
        <Moeda centavos={row.original.recuperado} />
      ) : (
        <span className="text-muted-foreground">não pago</span>
      ),
    size: 136,
    minSize: 120,
    meta: { headerTitle: "Recuperado", cellClassName: `${celula} ${direita}` },
  }),
  col.accessor("taxa", {
    header: ({ column }) => (
      <Cab
        column={column}
        icone={Percent}
        direita
        dica="Taxa de êxito do contrato com cada operadora, cobrada só sobre o que foi pago."
      >
        Taxa
      </Cab>
    ),
    cell: ({ row }) => {
      const l = row.original;
      if (!pago(l)) return nada;
      return (
        <span className="inline-flex items-baseline justify-end">
          <Moeda centavos={l.taxa} />
          <span className="ml-1.5 inline-block w-8 text-left text-xs text-muted-foreground">
            {l.tipo === "grupo" ? percentual(l.taxaExito) : ""}
          </span>
        </span>
      );
    },
    size: 156,
    minSize: 140,
    meta: { headerTitle: "Taxa", cellClassName: `${celula} ${direita}` },
  }),
  col.accessor("ficou", {
    header: ({ column }) => (
      <Cab column={column} icone={Wallet} direita dica="Recuperado menos a taxa de êxito.">
        Ficou
      </Cab>
    ),
    cell: ({ row }) => (pago(row.original) ? <Moeda centavos={row.original.ficou} /> : nada),
    size: 136,
    minSize: 120,
    meta: { headerTitle: "Ficou", cellClassName: `${celula} ${direita}` },
  }),
];

const ESCOPO = "tabela-extrato";
const ESTILOS = [
  // Como em Glosas: divisor de coluna só ao passar o mouse; cabeçalho não pinta a linha.
  `.${ESCOPO} [data-slot="data-grid-table-resize-handle"]::before{top:30%!important;bottom:30%!important;opacity:0;transition:opacity .15s}`,
  `.${ESCOPO} thead th:hover [data-slot="data-grid-table-resize-handle"]::before{opacity:1}`,
  `.${ESCOPO} tr>:nth-last-child(2){padding-inline-end:12px!important}`,
  `.${ESCOPO} thead tr:hover{background:transparent}`,
  // Linha da operadora (sem data-depth): o subtotal, no tom da faixa de Glosas; o nome
  // atravessa a coluna Motivo.
  `.${ESCOPO} tbody tr[data-row-id]:not([data-depth]){background:color-mix(in oklab,var(--muted) 55%,transparent)}`,
  `.${ESCOPO} tbody tr[data-row-id]:not([data-depth]) td{font-weight:500}`,
  `.${ESCOPO} tbody tr[data-row-id]:not([data-depth]) td:first-child{overflow:visible!important}`,
].join(" ");

function TabelaExtrato({ movs, totais: t }: { movs: readonly Movimento[]; totais: Totais }) {
  const dados = useMemo(() => linhas(movs), [movs]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useTable({
    features: dataGridFeatures,
    columns: COLUNAS,
    data: dados,
    getRowId: (l) => l.id,
    getSubRows: (l) => l.subRows,
    state: { sorting },
    onSortingChange: setSorting,
    initialState: {
      expanded: true,
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
  });
  return (
    <div className={ESCOPO}>
      <style>{ESTILOS}</style>
      <DataGrid
        table={table}
        recordCount={dados.length}
        tableLayout={{
          dense: true,
          rowBorder: true,
          headerBackground: false,
          width: "fixed",
          columnsResizable: true,
        }}
      >
        <DataGridContainer className="rounded-lg border bg-background">
          <DataGridScrollArea>
            <DataGridTable
              footerContent={
                // Como o rodapé de Glosas: a contagem à esquerda, os totais nas colunas.
                <tr className="bg-muted/30">
                  <td colSpan={3} className="h-9 px-3 text-xs text-muted-foreground">
                    <span className="font-medium tabular-nums text-foreground">
                      {movs.length} {movs.length === 1 ? "recurso enviado" : "recursos enviados"}
                    </span>
                  </td>
                  <td className="h-9 px-3 text-right text-xs tabular-nums">
                    <Moeda centavos={t.recuperado} />
                  </td>
                  <td className="h-9 px-3 text-right text-xs tabular-nums">
                    <span className="inline-flex items-baseline justify-end">
                      <Moeda centavos={t.taxa} />
                      <span className="ml-1.5 inline-block w-8" />
                    </span>
                  </td>
                  <td className="h-9 px-3 text-right text-xs font-medium tabular-nums">
                    <Moeda centavos={t.ficou} />
                  </td>
                </tr>
              }
            />
          </DataGridScrollArea>
        </DataGridContainer>
      </DataGrid>
    </div>
  );
}
