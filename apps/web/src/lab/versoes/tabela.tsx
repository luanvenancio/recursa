import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Banknote, Building2, Clock, FileText, Hash, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import type { ItemFila } from "../../api";
import { rotuloOperadora } from "../../modelo-fila";
import { motivoDe } from "../motivos";
import { Moeda, Operadora, PilulaPrazo, reais } from "./comuns";
import { agrupar, retornoEsperado, soma } from "./regras";

/**
 * PROTÓTIPO (/lab/versoes). Tabela de glosas agrupada por recomendação, no estilo do Attio.
 * Cada tipo de dado tem a sua forma: identificador em coluna própria e alinhada, dinheiro
 * em colunas à direita com a vírgula alinhada, operadora com ícone, prazo curto em pílula
 * amarela (o resto em texto). Pergunta: dá para ler "vale recorrer / não
 * compensa" e o prazo em 5 segundos, sem clicar?
 */
export type PropsTabela = {
  itens: ItemFila[];
  corte: number;
  onAbrir: (i: ItemFila) => void;
  /** Glosa aberta no painel, para destacar a linha. */
  abertoId: string | null;
};

const guia = (i: ItemFila) => i.guiaNumero.split("-").at(-1);
const nomeOperadora = (id: string) => rotuloOperadora(id).replace(/^Operadora /, "");
const indiceOperadora = (id: string) => [...id].reduce((s, c) => s + c.charCodeAt(0), 0);
const somaRetorno = (xs: readonly ItemFila[]) => xs.reduce((s, i) => s + retornoEsperado(i), 0);

const celula = "h-8 px-3 py-0 text-[13px]";
const direita = "text-right tabular-nums";

function Cab({
  icone: Icone,
  children,
  className,
  dica,
  alinhar,
}: {
  icone: typeof FileText;
  children: ReactNode;
  className?: string;
  /** Explicação curta do termo, para quem não é do faturamento. */
  dica?: string;
  alinhar?: "direita";
}) {
  const rotulo = dica ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-56">
        {dica}
      </TooltipContent>
    </Tooltip>
  ) : (
    children
  );
  return (
    <TableHead className={cn("h-8 px-3 text-xs font-medium text-muted-foreground", className)}>
      <span className={cn("inline-flex items-center gap-1.5", alinhar && "w-full justify-end")}>
        <Icone className="size-3.5 shrink-0" aria-hidden="true" />
        {rotulo}
      </span>
    </TableHead>
  );
}

function Cabecalho() {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <Cab icone={Hash} className="w-16">
          Guia
        </Cab>
        <Cab icone={FileText}>Motivo da glosa</Cab>
        <Cab icone={Building2} className="w-28">
          Operadora
        </Cab>
        <Cab
          icone={Banknote}
          className="w-28"
          alinhar="direita"
          dica="Glosa é o valor que a operadora recusou pagar neste item."
        >
          Valor glosado
        </Cab>
        <Cab
          icone={TrendingUp}
          className="w-36"
          alinhar="direita"
          dica="Valor glosado × chance de êxito (a chance vem do motivo, do histórico com a operadora e da reincidência): quanto se espera recuperar se recorrer."
        >
          Retorno esperado
        </Cab>
        <Cab icone={Clock} className="w-20" dica="Dias que restam para recorrer, pelo contrato.">
          Prazo
        </Cab>
        <TableHead className="hidden w-24 lg:table-cell" />
      </TableRow>
    </TableHeader>
  );
}

/** Linha de totais com os valores sob as colunas de dinheiro (como o "Add calculation"). */
function Totais({
  rotulo,
  itens,
  tom,
}: {
  rotulo: ReactNode;
  itens: ItemFila[];
  tom?: string;
}) {
  return (
    <>
      <TableCell colSpan={3} className={cn("h-8 px-3 py-0 text-xs", tom)}>
        {rotulo}
      </TableCell>
      <TableCell className={cn("h-8 px-3 py-0 text-xs", direita, tom)}>
        <Moeda centavos={soma(itens)} />
      </TableCell>
      <TableCell className={cn("h-8 px-3 py-0 text-xs", direita, tom)}>
        <Moeda centavos={somaRetorno(itens)} />
      </TableCell>
      <TableCell colSpan={2} />
    </>
  );
}

function Rodape({ itens }: { itens: ItemFila[] }) {
  return (
    <TableFooter>
      <TableRow className="hover:bg-transparent">
        <Totais
          tom="font-normal text-muted-foreground"
          rotulo={
            <>
              <span className="font-medium tabular-nums text-foreground">{itens.length}</span>{" "}
              glosas, soma
            </>
          }
          itens={itens}
        />
      </TableRow>
    </TableFooter>
  );
}

function Linha({
  i,
  ehVale,
  onAbrir,
  abertoId,
}: {
  i: ItemFila;
  ehVale: boolean;
  onAbrir: PropsTabela["onAbrir"];
  abertoId: string | null;
}) {
  return (
    <TableRow
      data-state={abertoId === i.itemId ? "selected" : undefined}
      onClick={() => onAbrir(i)}
      className={cn("group/linha cursor-pointer", !ehVale && "text-muted-foreground")}
    >
      <TableCell className={cn(celula, "tabular-nums")}>{guia(i)}</TableCell>
      <TableCell className={cn(celula, "truncate")}>{motivoDe(i.codigoGlosa)}</TableCell>
      <TableCell className={celula}>
        <Operadora nome={nomeOperadora(i.operadoraId)} indice={indiceOperadora(i.operadoraId)} />
      </TableCell>
      <TableCell className={cn(celula, direita)}>
        <Moeda centavos={i.valorGlosado} />
      </TableCell>
      <TableCell className={cn(celula, direita, ehVale && "font-medium")}>
        <Moeda centavos={retornoEsperado(i)} />
        <span className="ml-2 inline-block w-8 text-left text-xs font-normal text-muted-foreground">
          {Math.round(i.chance * 100)}%
        </span>
      </TableCell>
      <TableCell className={celula}>
        <PilulaPrazo dias={i.diasRestantes} tabela />
      </TableCell>
      <TableCell className={cn(celula, "hidden text-right lg:table-cell")}>
        <Button
          size="xs"
          variant={ehVale ? "outline" : "ghost"}
          className="opacity-0 transition-opacity group-hover/linha:opacity-100 focus-visible:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onAbrir(i);
          }}
        >
          {ehVale ? "Recorrer" : "Mesmo assim"}
        </Button>
      </TableCell>
    </TableRow>
  );
}

function Vazio() {
  return (
    <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
      Nenhuma glosa na fila. Envie um lote para começar.
    </p>
  );
}

function Moldura({ children }: { children: ReactNode }) {
  return (
    <ScrollArea className="rounded-lg border bg-background">
      <Table className="min-w-[760px] table-fixed">{children}</Table>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}

/** Lista única, com uma divisória no ponto do corte (a versão B, aprovada). */
export function Tabela({ itens, corte, onAbrir, abertoId }: PropsTabela) {
  const { vale, naoCompensa } = agrupar(itens, corte);
  if (itens.length === 0) return <Vazio />;

  const linha = (i: ItemFila, ehVale: boolean) => (
    <Linha key={i.itemId} i={i} ehVale={ehVale} onAbrir={onAbrir} abertoId={abertoId} />
  );

  return (
    <Moldura>
      <Cabecalho />
      <TableBody>
        {vale.map((i) => linha(i, true))}
        {naoCompensa.length > 0 ? (
          <TableRow className="border-y border-dashed bg-muted/50 hover:bg-muted/50">
            <TableCell colSpan={7} className="h-8 px-3 py-0 text-xs text-muted-foreground">
              Daqui para baixo, o retorno esperado é menor que{" "}
              <span className="font-medium text-foreground">{reais(corte)}</span>:{" "}
              {naoCompensa.length} {naoCompensa.length === 1 ? "glosa" : "glosas"},{" "}
              {reais(soma(naoCompensa))} glosados no total.
            </TableCell>
          </TableRow>
        ) : null}
        {naoCompensa.map((i) => linha(i, false))}
      </TableBody>
      <Rodape itens={itens} />
    </Moldura>
  );
}
