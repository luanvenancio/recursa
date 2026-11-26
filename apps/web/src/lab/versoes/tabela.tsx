import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
} from "@/components/reui/data-grid/data-grid";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { type ColumnDef, createColumnHelper, useTable } from "@tanstack/react-table";
import { Banknote, Building2, Clock, FileText, Hash, TrendingUp } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import type { ItemFila } from "../../api";
import { OperadoraRotulo } from "../../operadoras";
import { motivoDe } from "../motivos";
import { Chance, Moeda, Prazo, reais } from "./comuns";
import { agrupar, retornoEsperado, soma } from "./regras";

/**
 * Tabela de glosas sobre o Data Grid do ReUI (TanStack Table): cada coluna tem largura e
 * mínimo próprios, o Motivo absorve o espaço que sobra, e todo texto corta com "…" dentro
 * da célula em vez de invadir a vizinha. Ordem: as que valem recorrer, depois as que não
 * compensam (abaixo do corte), separadas por um filete tracejado.
 */
export type PropsTabela = {
  itens: ItemFila[];
  corte: number;
  onAbrir: (i: ItemFila) => void;
  /** Glosa aberta no painel, para destacar a linha. */
  abertoId: string | null;
  /** Linha sob o cursor do teclado (J/K). */
  cursorId?: string | null | undefined;
  /**
   * Envolve o número da guia num link de verdade (app com roteador): Ctrl/⌘+clique e
   * clique do meio abrem a glosa em outra aba.
   */
  link?: ((i: ItemFila, conteudo: ReactNode) => ReactNode) | undefined;
  /** Mouse ou foco chegou numa linha: hora de deixar a revisão pronta. */
  onIntencao?: ((i: ItemFila) => void) | undefined;
  /** Glosas que acabaram de chegar num lote importado, para marcar a linha. */
  novos?: ReadonlySet<string> | undefined;
  /** O que mostrar quando não há glosas (ex.: chamada para importar o primeiro lote). */
  vazio?: ReactNode;
};

type Linha = ItemFila & { ehVale: boolean };

const guia = (i: ItemFila) => i.guiaNumero.split("-").at(-1) ?? i.guiaNumero;
const somaRetorno = (xs: readonly ItemFila[]) => xs.reduce((s, i) => s + retornoEsperado(i), 0);
const glosas = (n: number) => `${n} ${n === 1 ? "glosa" : "glosas"}`;

/** Cabeçalho: ícone + rótulo; com dica, o rótulo ganha sublinhado pontilhado e tooltip. */
function Cab({
  icone: Icone,
  children,
  dica,
  direita,
}: {
  icone: typeof FileText;
  children: string;
  dica?: string;
  direita?: boolean;
}) {
  const rotulo = dica ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help truncate underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-56">
        {dica}
      </TooltipContent>
    </Tooltip>
  ) : (
    <span className="truncate">{children}</span>
  );
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground",
        direita && "justify-end",
      )}
    >
      <Icone className="size-3.5 shrink-0" aria-hidden="true" />
      {rotulo}
    </span>
  );
}

/** Texto que corta com "…" e mostra o inteiro no title. */
const Corta = ({ texto, className }: { texto: string; className?: string }) => (
  <span className={cn("block truncate", className)} title={texto}>
    {texto}
  </span>
);

const col = createColumnHelper<typeof dataGridFeatures, Linha>();
const celula = "px-3 py-0 h-8 text-corpo overflow-hidden";
const direita = "text-right tabular-nums";

// biome-ignore lint/suspicious/noExplicitAny: colunas com tipos de valor diferentes (padrão do TanStack)
type Coluna = ColumnDef<typeof dataGridFeatures, Linha, any>;

function colunas(link: PropsTabela["link"]): Coluna[] {
  return [
    col.accessor((i) => guia(i), {
      id: "guia",
      header: () => <Cab icone={Hash}>Guia</Cab>,
      cell: ({ row }) => {
        const conteudo = <span className="tabular-nums">{guia(row.original)}</span>;
        return link ? link(row.original, conteudo) : conteudo;
      },
      size: 84,
      minSize: 72,
      meta: { headerTitle: "Guia", cellClassName: celula },
    }),
    col.accessor((i) => motivoDe(i.codigoGlosa), {
      id: "motivo",
      header: () => <Cab icone={FileText}>Motivo da glosa</Cab>,
      cell: ({ getValue }) => <Corta texto={getValue()} />,
      size: 280,
      minSize: 180,
      meta: { headerTitle: "Motivo da glosa", cellClassName: celula, fillWidth: true },
    }),
    col.accessor("operadoraId", {
      id: "operadora",
      header: () => <Cab icone={Building2}>Operadora</Cab>,
      cell: ({ getValue }) => <OperadoraRotulo id={getValue()} />,
      size: 176,
      minSize: 150,
      meta: { headerTitle: "Operadora", cellClassName: celula },
    }),
    col.accessor("valorGlosado", {
      id: "valor",
      header: () => (
        <Cab
          icone={Banknote}
          direita
          dica="Glosa é o valor que a operadora recusou pagar neste item."
        >
          Valor glosado
        </Cab>
      ),
      cell: ({ getValue }) => <Moeda centavos={getValue()} />,
      size: 140,
      minSize: 136,
      meta: { headerTitle: "Valor glosado", cellClassName: cn(celula, direita) },
    }),
    col.accessor((i) => retornoEsperado(i), {
      id: "retorno",
      header: () => (
        <Cab
          icone={TrendingUp}
          direita
          dica="Valor glosado × chance de recuperar. A chance vem do motivo, do histórico com a operadora e da reincidência."
        >
          Retorno esperado
        </Cab>
      ),
      cell: ({ row, getValue }) => (
        <span className="inline-flex items-baseline justify-end gap-2">
          <span className={row.original.ehVale ? "font-medium" : undefined}>
            <Moeda centavos={getValue()} />
          </span>
          <span className="w-8 text-left text-xs">
            <Chance chance={row.original.chance} />
          </span>
        </span>
      ),
      size: 184,
      minSize: 176,
      meta: { headerTitle: "Retorno esperado", cellClassName: cn(celula, direita) },
    }),
    col.accessor("diasRestantes", {
      id: "prazo",
      header: () => (
        <Cab icone={Clock} dica="Dias que restam para recorrer, pelo contrato.">
          Prazo
        </Cab>
      ),
      cell: ({ getValue }) => <Prazo dias={getValue()} />,
      size: 96,
      minSize: 88,
      meta: { headerTitle: "Prazo", cellClassName: celula },
    }),
  ];
}

/**
 * Estado por linha (cursor do teclado, aberta, não compensa, primeira abaixo do corte) vai
 * por CSS sobre o `data-row-id` que o grid já põe em cada <tr>: o grid fica intocado.
 */
function estilos(
  escopo: string,
  d: {
    cursorId: string | null | undefined;
    abertoId: string | null;
    naoCompensa: readonly ItemFila[];
  },
) {
  const sel = (id: string) => `.${escopo} tr[data-row-id="${CSS.escape(id)}"]`;
  const regras: string[] = [];
  for (const i of d.naoCompensa) regras.push(`${sel(i.itemId)} td{color:var(--muted-foreground)}`);
  const primeira = d.naoCompensa[0];
  if (primeira) regras.push(`${sel(primeira.itemId)} td{border-top:1px dashed var(--border)}`);
  if (d.abertoId) regras.push(`${sel(d.abertoId)}{background:var(--muted)}`);
  if (d.cursorId)
    regras.push(
      `${sel(d.cursorId)}{background:var(--muted)}`,
      `${sel(d.cursorId)} td:first-child{box-shadow:inset 2px 0 0 var(--primary)}`,
    );
  return regras.join("\n");
}

const ESCOPO = "tabela-glosas";

export function Tabela({
  itens,
  corte,
  onAbrir,
  abertoId,
  cursorId,
  link,
  onIntencao,
  novos,
  vazio,
}: PropsTabela) {
  const { vale, naoCompensa } = agrupar(itens, corte);
  const dados = useMemo<Linha[]>(
    () => [
      ...vale.map((i) => ({ ...i, ehVale: true })),
      ...naoCompensa.map((i) => ({ ...i, ehVale: false })),
    ],
    [vale, naoCompensa],
  );
  const columns = useMemo(() => colunas(link), [link]);
  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: dados,
    getRowId: (i) => i.itemId,
    // A fila é uma lista só, sem páginas: a ordem é a do trabalho (J/K percorre tudo).
    initialState: { pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER } },
  });

  if (itens.length === 0) return <>{vazio ?? null}</>;

  const porId = new Map(dados.map((i) => [i.itemId, i]));
  const total = (xs: readonly ItemFila[]) => (
    <>
      <td className="h-9 px-3 text-right text-xs tabular-nums text-muted-foreground">
        <Moeda centavos={soma(xs)} />
      </td>
      <td className="h-9 px-3 text-right text-xs tabular-nums text-muted-foreground">
        <span className="inline-flex items-baseline justify-end gap-2">
          <Moeda centavos={somaRetorno(xs)} />
          <span className="w-8" />
        </span>
      </td>
      <td />
    </>
  );

  return (
    <div
      className={ESCOPO}
      onPointerOver={
        onIntencao
          ? (e) => {
              const id = (e.target as HTMLElement)
                .closest("tr[data-row-id]")
                ?.getAttribute("data-row-id");
              const i = id ? porId.get(id) : undefined;
              if (i) onIntencao(i);
            }
          : undefined
      }
    >
      <style>{estilos(ESCOPO, { cursorId, abertoId, naoCompensa })}</style>
      <DataGrid
        table={table}
        recordCount={dados.length}
        onRowClick={(i) => onAbrir(i)}
        getRowStatus={(i) => (novos?.has(i.itemId) ? "new" : undefined)}
        tableLayout={{ dense: true, rowBorder: true, headerBackground: false, width: "fixed", columnsResizable: true }}
        tableClassNames={{ rowNew: "bg-info/5" }}
      >
        <DataGridContainer className="rounded-lg border bg-background">
          <DataGridScrollArea>
            <DataGridTable
              footerContent={
                <tr className="bg-muted/30">
                  <td colSpan={3} className="h-9 px-3 text-xs text-muted-foreground">
                    <span className="font-medium tabular-nums text-foreground">
                      {glosas(itens.length)}
                    </span>
                    {naoCompensa.length > 0 ? (
                      <>
                        {" "}
                        · {vale.length} valem recorrer · {naoCompensa.length} abaixo de{" "}
                        {reais(corte)} (abaixo do filete)
                      </>
                    ) : null}
                  </td>
                  {total(itens)}
                </tr>
              }
            />
          </DataGridScrollArea>
        </DataGridContainer>
      </DataGrid>
    </div>
  );
}
