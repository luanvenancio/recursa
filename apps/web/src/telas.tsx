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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Link,
  Outlet,
  getRouteApi,
  useMatchRoute,
  useNavigate,
  useRouteContext,
} from "@tanstack/react-router";
import {
  Banknote,
  ChevronsUpDown,
  FileCheck2,
  FolderOpen,
  Gauge,
  Inbox,
  Menu,
  Receipt,
  RotateCcw,
  RotateCw,
  SearchX,
  TriangleAlert,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "./Upload";
import type { ItemFila } from "./api";
import { useAtalhos } from "./atalhos";
import { useDados } from "./dados";
import { PaginaRevisao } from "./lab/versoes/PaginaRevisao";
import { reais } from "./lab/versoes/comuns";
import { CORTE_PADRAO, agrupar } from "./lab/versoes/regras";
import { Panorama, RESULTADOS } from "./lab/versoes/resultado";
import { Tabela } from "./lab/versoes/tabela";
import { casaBusca, rotuloOperadora } from "./modelo-fila";
import { type ResumoLoteNaFila, resumoLoteNaFila } from "./modelos";
import { NumeroAnimado } from "./numero-animado";
import { BarraGlosas, type Filtros, TopoGlosas } from "./topo-glosas";

/** Telas do app principal (visual aprovado no lab: topo C, tabela B, revisão A, resultado A). */

const rotaGlosas = getRouteApi("/_app/glosas");
const rotaRevisao = getRouteApi("/_app/glosas/$itemId");

/** Glosas na ordem em que a faturista as percorre: a da tabela, com os filtros da URL. */
function useOrdem() {
  const { fila } = useDados();
  const { operadora, corte = CORTE_PADRAO, busca, prazo } = rotaGlosas.useSearch();
  return useMemo(() => {
    const ativa = fila?.ativa ?? [];
    const itens = ativa.filter(
      (i) =>
        (!operadora || i.operadoraId === operadora) &&
        (prazo === undefined || i.diasRestantes <= prazo) &&
        casaBusca(i, busca ?? ""),
    );
    const { vale, naoCompensa } = agrupar(itens, corte);
    return {
      ativa,
      itens,
      ordem: [...vale, ...naoCompensa],
      operadora,
      corte,
      busca: busca ?? "",
      prazo: prazo ?? null,
    };
  }, [fila, operadora, corte, busca, prazo]);
}

/** Abre uma glosa. Os filtros vão junto (retainSearchParams em rotas.tsx). */
function useAbrirGlosa() {
  const navigate = useNavigate();
  return (i: ItemFila) => void navigate({ to: "/glosas/$itemId", params: { itemId: i.itemId } });
}

function Alerta({ children }: { children: ReactNode }) {
  const { carregar } = useDados();
  return (
    <Empty role="alert" className="border border-destructive/30">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="bg-destructive/10 text-destructive">
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>Não deu para carregar as glosas</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onClick={() => void carregar()}>
          <RotateCw data-icon="inline-start" aria-hidden="true" />
          Tentar de novo
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function Rolagem({ children }: { children: ReactNode }) {
  const { erro } = useDados();
  return (
    <ScrollArea
      className="min-h-0 flex-1"
      viewportProps={{ "data-scroll-restoration-id": "conteudo" }}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-6">
        {erro ? <Alerta>{erro}</Alerta> : null}
        {children}
      </div>
    </ScrollArea>
  );
}

function Carregando({ children = "Carregando as glosas…" }: { children?: ReactNode }) {
  const { erro } = useDados();
  if (erro) return null;
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyDescription>
          <output>{children}</output>
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function Item({
  icone,
  children,
  ativo,
  to,
  onClick,
}: {
  icone: ReactNode;
  children: ReactNode;
  ativo: boolean;
  to: "/glosas" | "/pagamentos" | "/lotes" | "/qualidade";
  onClick: () => void;
}) {
  return (
    <li>
      <Link
        to={to}
        search={{}}
        aria-current={ativo ? "page" : undefined}
        onClick={onClick}
        className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-corpo outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          ativo
            ? "bg-sidebar-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60"
        }`}
      >
        {icone}
        {children}
      </Link>
    </li>
  );
}

/** Moldura: menu lateral, topo e a tela da rota. Menu e topo ficam parados na transição. */
export function Shell() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { fila, dinheiro, reiniciar, reiniciando } = useDados();
  const navigate = useNavigate();
  const casa = useMatchRoute();
  const naRevisao = Boolean(casa({ to: "/glosas/$itemId" }));
  const nasGlosas = Boolean(casa({ to: "/glosas", fuzzy: true }));
  const emPagamentos = Boolean(casa({ to: "/pagamentos" }));
  const emLotes = Boolean(casa({ to: "/lotes" }));
  const emQualidade = Boolean(casa({ to: "/qualidade" }));
  const { paginas } = useRouteContext({ from: "__root__" });

  const fecharMenu = () => setMenuAberto(false);

  const conteudoMenu = (
    <>
      <div className="flex items-center gap-2 px-1.5 py-1 text-sm font-semibold">
        <span
          aria-hidden="true"
          className="flex size-6 items-center justify-center rounded-md bg-primary text-xs text-primary-foreground"
        >
          R
        </span>
        Recursa
        <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
      </div>
      <nav aria-label="Principal">
        <ul className="space-y-0.5">
          <Item
            ativo={nasGlosas}
            to="/glosas"
            onClick={fecharMenu}
            icone={<Receipt className="size-4" aria-hidden="true" />}
          >
            Glosas
            <span className="ml-auto text-xs tabular-nums text-muted-foreground">
              {fila?.ativa.length ?? ""}
            </span>
          </Item>
          <Item
            ativo={emPagamentos}
            to="/pagamentos"
            onClick={fecharMenu}
            icone={<Banknote className="size-4" aria-hidden="true" />}
          >
            Pagamentos
          </Item>
          {paginas ? (
            <>
              <Item
                ativo={emLotes}
                to="/lotes"
                onClick={fecharMenu}
                icone={<FolderOpen className="size-4" aria-hidden="true" />}
              >
                Lotes
              </Item>
              <Item
                ativo={emQualidade}
                to="/qualidade"
                onClick={fecharMenu}
                icone={<Gauge className="size-4" aria-hidden="true" />}
              >
                Qualidade
              </Item>
            </>
          ) : null}
        </ul>
      </nav>
      {dinheiro ? (
        <div className="mt-auto px-2">
          <p className="text-xs text-muted-foreground">Recuperado pela clínica</p>
          <NumeroAnimado
            valor={dinheiro.recuperado}
            formatar={reais}
            className="text-sm font-semibold"
          />
        </div>
      ) : null}
      <p className={`${dinheiro ? "" : "mt-auto "}px-2 text-xs text-muted-foreground`}>
        Dados 100% sintéticos. Envio simulado.
      </p>
    </>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
        <aside
          className="hidden w-60 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-3 md:flex"
          style={{ viewTransitionName: "menu" }}
        >
          {conteudoMenu}
        </aside>

        <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="flex w-64 flex-col gap-3 bg-sidebar p-3 md:hidden"
          >
            <SheetTitle className="sr-only">Menu</SheetTitle>
            {conteudoMenu}
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header
            className="flex h-12 shrink-0 items-center justify-between border-b bg-background px-3 md:px-5"
            style={{ viewTransitionName: "topo" }}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <Button
                variant="ghost"
                size="icon-sm"
                className="md:hidden"
                aria-label="Abrir menu"
                onClick={() => setMenuAberto(true)}
              >
                <Menu />
              </Button>
              {emPagamentos ? (
                <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : emLotes ? (
                <FolderOpen className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : emQualidade ? (
                <Gauge className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
              {emPagamentos
                ? "Pagamentos"
                : emLotes
                  ? "Lotes"
                  : emQualidade
                    ? "Qualidade"
                    : "Glosas"}
              {naRevisao ? (
                <span className="font-normal text-muted-foreground">/ Revisão</span>
              ) : null}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => {
                void reiniciar().then(() => navigate({ to: "/glosas" }));
              }}
              disabled={reiniciando}
            >
              <RotateCcw data-icon="inline-start" />
              {reiniciando ? "Reiniciando…" : "Reiniciar demo"}
            </Button>
          </header>

          <Outlet />
        </div>
      </div>
    </TooltipProvider>
  );
}

/** /glosas: o topo com o dinheiro e a fila, com filtros na URL e navegação por teclado. */
export function TelaFila() {
  const { dinheiro, cache, ultimaAberta, fila } = useDados();
  const { ativa, itens, ordem: ordemFila, operadora, corte, busca, prazo } = useOrdem();
  // Com a tabela ordenada por coluna, J/K seguem a ordem da tela, não a da fila.
  const [idsTela, setIdsTela] = useState<string[] | null>(null);
  const ordem = useMemo(() => {
    if (!idsTela || idsTela.length !== ordemFila.length) return ordemFila;
    const porId = new Map(ordemFila.map((i) => [i.itemId, i]));
    const r = idsTela.flatMap((id) => porId.get(id) ?? []);
    return r.length === ordemFila.length ? r : ordemFila;
  }, [idsTela, ordemFila]);
  const { importar, lote, sem } = rotaGlosas.useSearch();
  const resumoLote = lote && fila ? resumoLoteNaFila(fila, lote) : null;
  const novos = useMemo(
    () => new Set(lote ? ativa.filter((i) => i.loteId === lote).map((i) => i.itemId) : []),
    [ativa, lote],
  );
  const navigate = useNavigate({ from: "/glosas/" });
  const abrir = useAbrirGlosa();
  const operadoras = useMemo(() => [...new Set(ativa.map((i) => i.operadoraId))], [ativa]);

  // Cursor do teclado. Volta da revisão parado na glosa de onde se veio.
  const [cursorId, setCursorId] = useState<string | null>(ultimaAberta);
  const idCursor = ordem.some((i) => i.itemId === cursorId) ? cursorId : null;
  const mover = (passo: 1 | -1) => {
    const atual = ordem.findIndex((i) => i.itemId === idCursor);
    const destino =
      atual < 0
        ? passo === 1
          ? 0
          : ordem.length - 1
        : Math.min(ordem.length - 1, Math.max(0, atual + passo));
    const i = ordem[destino];
    if (!i) return;
    setCursorId(i.itemId);
    void cache.aquecer();
  };
  useAtalhos({
    j: () => mover(1),
    k: () => mover(-1),
    ArrowDown: () => mover(1),
    ArrowUp: () => mover(-1),
    Enter: () => {
      const i = ordem.find((x) => x.itemId === idCursor);
      if (i) abrir(i);
    },
    "/": () => document.getElementById("busca-glosas")?.focus(),
  });
  useEffect(() => {
    if (!idCursor) return;
    document
      .querySelector(`tr[data-row-id="${CSS.escape(idCursor)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [idCursor]);

  const filtrar = (busca: {
    operadora?: string | undefined;
    corte?: number | undefined;
    busca?: string | undefined;
    prazo?: number | undefined;
    importar?: boolean | undefined;
    lote?: string | undefined;
    sem?: number | undefined;
  }) => void navigate({ search: (s) => ({ ...s, ...busca }), replace: true });
  const abrirImportar = () => filtrar({ importar: true });
  const ctxTopo = {
    ativa,
    itens,
    operadoras,
    f: { operadora: operadora ?? null, corte, busca, prazo },
    set: (p: Partial<Filtros>) =>
      filtrar({
        ...("operadora" in p ? { operadora: p.operadora ?? undefined } : {}),
        ...("corte" in p ? { corte: p.corte } : {}),
        ...("busca" in p ? { busca: p.busca || undefined } : {}),
        ...("prazo" in p ? { prazo: p.prazo ?? undefined } : {}),
      }),
    abrir,
    importar: abrirImportar,
  };

  if (!dinheiro) {
    return (
      <Rolagem>
        <Carregando />
      </Rolagem>
    );
  }

  return (
    <Rolagem>
      <PainelImportar
        aberto={importar ?? false}
        onFechar={() => filtrar({ importar: undefined })}
        onVerLote={(id) => filtrar({ importar: undefined, lote: id, sem: undefined })}
        onAceito={(l) =>
          filtrar({ importar: undefined, lote: l.id, sem: l.semCorrespondencia || undefined })
        }
      />

      <TopoGlosas {...ctxTopo} />

      {resumoLote ? (
        <AvisoLote
          resumo={resumoLote}
          semCorrespondencia={sem ?? 0}
          onDispensar={() => filtrar({ lote: undefined, sem: undefined })}
        />
      ) : null}

      <section aria-label="Glosas para recorrer" className="space-y-3">
        <BarraGlosas {...ctxTopo} />

        <Tabela
          itens={itens}
          corte={corte}
          onAbrir={abrir}
          abertoId={null}
          cursorId={idCursor}
          link={(i, conteudo) => (
            <Link
              to="/glosas/$itemId"
              params={{ itemId: i.itemId }}
              className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              // A linha inteira também abre; o link é para outra aba e para o leitor de tela.
              onClick={(e) => e.stopPropagation()}
            >
              {conteudo}
            </Link>
          )}
          novos={novos}
          onOrdem={setIdsTela}
          vazio={
            ativa.length === 0 ? (
              <FilaVazia onImportar={abrirImportar} />
            ) : (
              <SemResultado
                onLimpar={() =>
                  filtrar({ operadora: undefined, busca: undefined, prazo: undefined })
                }
              />
            )
          }
        />
      </section>
    </Rolagem>
  );
}

/** /glosas/$itemId: a revisão. A ordem (e "3 de 12") segue os filtros da URL. */
export function TelaRevisao() {
  const { itemId } = rotaRevisao.useParams();
  const { lateral } = useRouteContext({ from: "__root__" });
  const { fila, cliente, cache, carregar, setUltimaAberta } = useDados();
  const { ativa, ordem } = useOrdem();
  const navigate = useNavigate();

  // Depois de enviada, a glosa sai da fila ativa, mas a resposta dela continua na tela.
  const ultimo = useRef<ItemFila | null>(null);
  const achado = ativa.find((i) => i.itemId === itemId);
  if (achado) ultimo.current = achado;
  const item = achado ?? (ultimo.current?.itemId === itemId ? ultimo.current : null);

  useEffect(() => {
    if (item) setUltimaAberta(item.itemId);
  }, [item, setUltimaAberta]);

  const voltar = () => void navigate({ to: "/glosas" });

  if (!fila) {
    return (
      <Rolagem>
        <Carregando />
      </Rolagem>
    );
  }
  if (!item) return <ForaDaFila />;

  const ir = (destino: ItemFila) =>
    void navigate({ to: "/glosas/$itemId", params: { itemId: destino.itemId } });

  return (
    <PaginaRevisao
      item={item}
      cliente={cliente}
      fila={ordem}
      simularDivergencia={false}
      lateral={lateral}
      onAbrir={ir}
      onVoltar={voltar}
      onRespondido={() => void carregar()}
      abrir={cache.abrir}
      pronto={cache.pronto}
      aoEnviar={cache.esquecer}
      // A próxima da fila é intenção clara: gera o recurso dela de verdade, não só lê.
      onPreparar={(i) => void cache.abrir(i.itemId)}
    />
  );
}

/** Glosa que não está (ou não está mais) na fila ativa: link velho, enviada ou vencida. */
export function ForaDaFila() {
  return (
    <Rolagem>
      <Empty className="mx-auto max-w-lg border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileCheck2 />
          </EmptyMedia>
          <EmptyTitle>Essa glosa não está mais na fila</EmptyTitle>
          <EmptyDescription>
            O recurso dela já foi enviado ou o prazo de recurso acabou.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" size="sm" asChild>
            <Link to="/glosas">Voltar às glosas</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </Rolagem>
  );
}

export function TelaPagamentos() {
  const { dinheiro, pagamentos, valoresIniciais } = useDados();
  const Resultado = RESULTADOS.a.Comp;
  return (
    <Rolagem>
      {dinheiro ? (
        <section aria-label="Resultado para a clínica" className="space-y-6">
          <Panorama d={dinheiro} />
          <Resultado d={dinheiro} pagamentos={pagamentos} valoresIniciais={valoresIniciais} />
        </section>
      ) : (
        <Carregando>Carregando os pagamentos…</Carregando>
      )}
    </Rolagem>
  );
}

/** "Importar lote": painel lateral da fila. Lote aceito fecha o painel e marca as glosas novas. */
export function PainelImportar({
  aberto,
  onFechar,
  onAceito,
  onVerLote,
}: {
  aberto: boolean;
  onFechar: () => void;
  onAceito: (lote: { id: string; semCorrespondencia: number }) => void;
  onVerLote: (loteId: string) => void;
}) {
  const { cliente, carregar } = useDados();
  const { importar } = useRouteContext({ from: "__root__" });
  const props = {
    cliente,
    onAceito: async (l: { id: string; semCorrespondencia: number }) => {
      await carregar();
      onAceito(l);
    },
    onVerLote,
  };
  if (importar) {
    return (
      <Sheet open={aberto} onOpenChange={(v) => (v ? null : onFechar())}>
        <SheetContent
          side="right"
          className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
        >
          {aberto ? importar(props) : <SheetTitle className="sr-only">Importar lote</SheetTitle>}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Sheet open={aberto} onOpenChange={(v) => (v ? null : onFechar())}>
      <SheetContent
        side="right"
        className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="px-5 pt-5 pb-4">
          <SheetTitle>Importar lote</SheetTitle>
          <SheetDescription className="text-corpo">
            XML do lote e demonstrativo da operadora.
          </SheetDescription>
        </SheetHeader>
        {/* Remonta a cada abertura: o painel sempre começa vazio. */}
        {aberto ? <Upload {...props} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function AvisoLote({
  resumo,
  semCorrespondencia: n,
  onDispensar,
}: {
  resumo: ResumoLoteNaFila;
  semCorrespondencia: number;
  onDispensar: () => void;
}) {
  return (
    <output className="flex items-start gap-3 rounded-lg border border-info/30 bg-info/5 p-4">
      <div className="min-w-0 flex-1 text-corpo">
        <p className="font-medium">
          Lote importado
          {resumo.operadoraId ? ` da ${rotuloOperadora(resumo.operadoraId)}` : ""}:{" "}
          {resumo.glosas === 0
            ? "nenhuma glosa nova para recorrer"
            : `${resumo.glosas} ${resumo.glosas === 1 ? "glosa nova" : "glosas novas"} na fila`}
        </p>
        <p className="mt-0.5 text-muted-foreground">
          {resumo.glosas > 0 ? (
            <>
              {reais(resumo.valorGlosado)} glosados,{" "}
              <span className="font-medium text-foreground">
                {reais(resumo.retornoEsperado)} de retorno esperado
              </span>
              . {resumo.valem} de {resumo.glosas} valem recorrer. As novas estão marcadas na tabela.
            </>
          ) : null}
          {resumo.vencidas.itens > 0
            ? ` ${resumo.vencidas.itens} ${resumo.vencidas.itens === 1 ? "glosa chegou" : "glosas chegaram"} com o prazo de recurso já vencido (${reais(resumo.vencidas.valor)} perdidos).`
            : ""}
          {n > 0
            ? ` ${n} ${n === 1 ? "linha" : "linhas"} do demonstrativo não ${n === 1 ? "bate" : "batem"} com nenhuma guia: confira com a operadora.`
            : ""}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Dispensar aviso do lote"
        onClick={onDispensar}
      >
        <X aria-hidden="true" />
      </Button>
    </output>
  );
}

function FilaVazia({ onImportar }: { onImportar: () => void }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>Nenhuma glosa na fila</EmptyTitle>
        <EmptyDescription>
          Importe o lote faturado e o demonstrativo da operadora. As glosas aparecem aqui, na ordem
          em que vale recorrer.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button size="sm" onClick={onImportar}>
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          Importar lote
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function SemResultado({ onLimpar }: { onLimpar: () => void }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX />
        </EmptyMedia>
        <EmptyTitle>Nenhuma glosa com esses filtros</EmptyTitle>
        <EmptyDescription>Mude a busca ou o prazo, ou volte a ver a fila inteira.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onClick={onLimpar}>
          Limpar filtros
        </Button>
      </EmptyContent>
    </Empty>
  );
}
