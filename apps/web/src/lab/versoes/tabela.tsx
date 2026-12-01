import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
} from "@/components/reui/data-grid/data-grid";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  type ColumnDef,
  type SortingState,
  createColumnHelper,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Banknote,
  Building2,
  Clock,
  FileText,
  Hash,
  TrendingUp,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import type { ItemFila } from "../../api";
import { OperadoraRotulo, nomeOperadora } from "../../operadoras";
import { motivoDe } from "../motivos";
import { Chance, Moeda, Prazo, reais } from "./comuns";
import { agrupar, retornoEsperado, soma } from "./regras";

/**
 * Tabela de glosas sobre o Data Grid do ReUI (TanStack Table): cada coluna tem largura e
 * mínimo próprios, o Motivo absorve o espaço que sobra, e todo texto corta com "…" dentro
 * da célula em vez de invadir a vizinha. Ordem: as que valem recorrer, depois as que não
 * compensam (abaixo do corte), separadas por uma faixa que diz o corte. Ordenada por coluna,
 * a faixa sai e o rodapé diz quantas estão abaixo do corte.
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
  /** Botão do mouse desceu na linha: o clique vem em ~100ms, então já começa a abrir. */
  onPressionar?: ((i: ItemFila) => void) | undefined;
  /** Glosas que acabaram de chegar num lote importado, para marcar a linha. */
  novos?: ReadonlySet<string> | undefined;
  /** Ordem visível mudou (ordenação por coluna): para J/K seguir o que está na tela. */
  onOrdem?: ((ids: string[]) => void) | undefined;
  /** O que mostrar quando não há glosas (ex.: chamada para importar o primeiro lote). */
  vazio?: ReactNode;
};

/** `separador`: a faixa do corte, uma linha que não é glosa (sem clique, sem hover). */
type Linha = ItemFila & { ehVale: boolean; separador?: string };
const ID_CORTE = "__corte";

const guia = (i: ItemFila) => i.guiaNumero.split("-").at(-1) ?? i.guiaNumero;
const somaRetorno = (xs: readonly ItemFila[]) => xs.reduce((s, i) => s + retornoEsperado(i), 0);
const glosas = (n: number) => `${n} ${n === 1 ? "glosa" : "glosas"}`;

/** Cabeçalho: ícone + rótulo; com dica, o rótulo ganha sublinhado pontilhado e tooltip. */
type Ordenavel = {
  getIsSorted: () => false | "asc" | "desc";
  getToggleSortingHandler: () => ((e: unknown) => void) | undefined;
};

/**
 * Cabeçalho: ícone + rótulo, e o próprio cabeçalho ordena (clique: crescente, decrescente,
 * volta à ordem da fila). A seta só aparece na coluna ordenada ou ao passar o mouse.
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
      header: ({ column }) => (
        <Cab column={column} icone={Hash}>
          Guia
        </Cab>
      ),
      cell: ({ row }) => {
        if (row.original.separador !== undefined)
          return <span className="faixa-corte">{row.original.separador}</span>;
        const conteudo = <span className="tabular-nums">{guia(row.original)}</span>;
        return link ? link(row.original, conteudo) : conteudo;
      },
      size: 84,
      minSize: 72,
      meta: { headerTitle: "Guia", cellClassName: celula },
    }),
    col.accessor((i) => motivoDe(i), {
      id: "motivo",
      header: ({ column }) => (
        <Cab column={column} icone={FileText}>
          Motivo da glosa
        </Cab>
      ),
      cell: ({ row, getValue }) =>
        row.original.separador !== undefined ? null : <Corta texto={getValue()} />,
      size: 280,
      minSize: 180,
      meta: { headerTitle: "Motivo da glosa", cellClassName: celula, fillWidth: true },
    }),
    col.accessor((i) => nomeOperadora(i.operadoraId), {
      id: "operadora",
      header: ({ column }) => (
        <Cab column={column} icone={Building2}>
          Operadora
        </Cab>
      ),
      cell: ({ row }) =>
        row.original.separador !== undefined ? null : (
          <OperadoraRotulo id={row.original.operadoraId} />
        ),
      size: 176,
      minSize: 150,
      meta: { headerTitle: "Operadora", cellClassName: celula },
    }),
    col.accessor("valorGlosado", {
      id: "valor",
      header: ({ column }) => (
        <Cab
          column={column}
          icone={Banknote}
          direita
          dica="Glosa é o valor que a operadora recusou pagar neste item."
        >
          Valor glosado
        </Cab>
      ),
      cell: ({ row, getValue }) =>
        row.original.separador !== undefined ? null : <Moeda centavos={getValue()} />,
      size: 140,
      minSize: 136,
      meta: { headerTitle: "Valor glosado", cellClassName: cn(celula, direita) },
    }),
    col.accessor((i) => retornoEsperado(i), {
      id: "retorno",
      header: ({ column }) => (
        <Cab
          column={column}
          icone={TrendingUp}
          direita
          dica="Valor glosado × chance de recuperar. A chance vem do motivo, do histórico com a operadora e da reincidência."
        >
          Retorno esperado
        </Cab>
      ),
      cell: ({ row, getValue }) =>
        row.original.separador !== undefined ? null : (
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
      header: ({ column }) => (
        <Cab column={column} icone={Clock} dica="Dias que restam para recorrer, pelo contrato.">
          Prazo
        </Cab>
      ),
      cell: ({ row, getValue }) =>
        row.original.separador !== undefined ? null : <Prazo dias={getValue()} coluna />,
      size: 108,
      minSize: 104,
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
    /** Linhas em cinza: as que não compensam, ordenadas ou não. */
    cinza: readonly ItemFila[];
    /** A faixa do corte está na tabela (não está quando ordenada por coluna). */
    faixa: boolean;
  },
) {
  const sel = (id: string) => `.${escopo} tr[data-row-id="${CSS.escape(id)}"]`;
  // Divisores de coluna: só um traço curto no cabeçalho, ao passar o mouse (para redimensionar).
  const alca = `.${escopo} [data-slot="data-grid-table-resize-handle"]`;
  const regras: string[] = [
    `${alca}::before{top:30%!important;bottom:30%!important;opacity:0;transition:opacity .15s}`,
    `.${escopo} thead th:hover ${alca}::before,${alca}:hover::before{opacity:1}`,
    // O grid reserva 32px à direita da última coluna; aqui a última é o Prazo, curto.
    `.${escopo} tr>:nth-last-child(2){padding-inline-end:12px!important}`,
    // Cabeçalho não pinta a linha inteira no hover: só o botão da coluna, no tom das linhas.
    `.${escopo} thead tr:hover{background:transparent}`,
  ];
  for (const i of d.cinza) regras.push(`${sel(i.itemId)} td{color:var(--muted-foreground)}`);
  // A faixa do corte: não reage ao mouse; o texto atravessa as colunas vazias.
  if (d.faixa)
    regras.push(
      `${sel(ID_CORTE)}{pointer-events:none;background:color-mix(in oklab,var(--muted) 55%,transparent)!important}`,
      `${sel(ID_CORTE)} td{height:28px!important}`,
      `${sel(ID_CORTE)} td:first-child{overflow:visible!important;white-space:nowrap}`,
      `.${escopo} .faixa-corte{font-size:12px;font-weight:500;color:var(--muted-foreground)}`,
    );
  if (d.abertoId) regras.push(`${sel(d.abertoId)}{background:var(--muted)}`);
  if (d.cursorId)
    regras.push(
      `${sel(d.cursorId)}{background:var(--muted)}`,
      `${sel(d.cursorId)} td:first-child{box-shadow:inset 2px 0 0 var(--primary)}`,
    );
  return regras.join(" ");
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
  onPressionar,
  novos,
  vazio,
  onOrdem,
}: PropsTabela) {
  const { vale, naoCompensa } = agrupar(itens, corte);
  const [sorting, setSorting] = useState<SortingState>([]);
  const ordenado = sorting.length > 0;
  const primeiraAbaixo = naoCompensa[0];
  const comFaixa = Boolean(primeiraAbaixo && vale.length > 0 && !ordenado);
  const rotuloCorte = `Não compensa recorrer · retorno esperado abaixo de ${reais(corte)}`;
  const dados = useMemo<Linha[]>(
    () => [
      ...vale.map((i) => ({ ...i, ehVale: true })),
      ...(comFaixa && primeiraAbaixo
        ? [{ ...primeiraAbaixo, itemId: ID_CORTE, ehVale: false, separador: rotuloCorte }]
        : []),
      ...naoCompensa.map((i) => ({ ...i, ehVale: false })),
    ],
    [vale, naoCompensa, comFaixa, primeiraAbaixo, rotuloCorte],
  );
  const columns = useMemo(() => colunas(link), [link]);
  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: dados,
    getRowId: (i) => i.itemId,
    // A fila é uma lista só, sem páginas: a ordem é a do trabalho (J/K percorre tudo).
    state: { sorting },
    onSortingChange: setSorting,
    initialState: { pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER } },
  });
  const idsVisiveis = table
    .getRowModel()
    .rows.map((r) => r.id)
    .filter((id) => id !== ID_CORTE)
    .join("|");
  useEffect(() => {
    onOrdem?.(idsVisiveis ? idsVisiveis.split("|") : []);
  }, [idsVisiveis, onOrdem]);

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
      onPointerDown={
        onPressionar
          ? (e) => {
              if (e.button !== 0) return;
              const id = (e.target as HTMLElement)
                .closest("tr[data-row-id]")
                ?.getAttribute("data-row-id");
              const i = id ? porId.get(id) : undefined;
              if (i && i.separador === undefined) onPressionar(i);
            }
          : undefined
      }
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
      <style>
        {estilos(ESCOPO, {
          cursorId,
          abertoId,
          cinza: naoCompensa,
          faixa: comFaixa,
        })}
      </style>
      <DataGrid
        table={table}
        recordCount={dados.length}
        onRowClick={(i) => {
          if (i.separador === undefined) onAbrir(i);
        }}
        getRowStatus={(i) => (novos?.has(i.itemId) ? "new" : undefined)}
        tableLayout={{
          dense: true,
          rowBorder: true,
          headerBackground: false,
          width: "fixed",
          columnsResizable: true,
        }}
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
                    {/* Sem a faixa (ordenada, ou todas abaixo), o rodapé explica o cinza. */}
                    {naoCompensa.length > 0 && !comFaixa ? (
                      <>
                        {" "}
                        · {naoCompensa.length} abaixo de {reais(corte)}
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
