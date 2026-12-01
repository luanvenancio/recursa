import { IconTile } from "@/components/reui/icon-tile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
// Duotone só nos ícones da navegação; o resto do app segue no lucide.
import { MoneyWavy, Receipt } from "@phosphor-icons/react";
import {
  Link,
  Outlet,
  getRouteApi,
  useMatchRoute,
  useNavigate,
  useRouteContext,
} from "@tanstack/react-router";
import {
  Check,
  ChevronRight,
  Copy,
  FileCheck2,
  FileX,
  Inbox,
  Menu,
  RotateCw,
  SearchX,
  TriangleAlert,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Toaster } from "sonner";
import { Upload, entregarArquivos } from "./Upload";
import type { ItemFila } from "./api";
import { useAtalhos } from "./atalhos";
import { useDados } from "./dados";
import { PaginaPagamentos } from "./extrato-pagamentos";
import { PrimeiroUsoVariantes, comVariante } from "./lab/primeiro-uso/Variantes";
import { EsqueletoPaginaRevisao, PaginaRevisao } from "./lab/versoes/PaginaRevisao";
import { ID_TOPO_REVISAO } from "./lab/versoes/cabecalho-revisao";
import { reais } from "./lab/versoes/comuns";
import { CORTE_PADRAO, agrupar } from "./lab/versoes/regras";
import { Tabela } from "./lab/versoes/tabela";
import { LogoRecursa } from "./logo";
import { casaBusca, rotuloOperadora } from "./modelo-fila";
import { type ResumoLoteNaFila, resumoLoteNaFila } from "./modelos";
import { NumeroAnimado } from "./numero-animado";
import { BuscaGlosas, type Filtros, TopoGlosas } from "./topo-glosas";
import { useVarredura } from "./varredura";

/** Telas do app principal (visual aprovado no lab: topo C, tabela B, revisão A, resultado A). */

const rotaGlosas = getRouteApi("/_app/glosas");
const rotaRevisao = getRouteApi("/_app/glosas/$itemId");

/** Glosas na ordem em que a faturista as percorre: a da tabela, com os filtros da URL. */
function useOrdem() {
  const { fila } = useDados();
  const { operadora, busca, prazo, lote, novas, motivo } = rotaGlosas.useSearch();
  // O corte é regra da clínica, não filtro da tela: fixo.
  const corte = CORTE_PADRAO;
  return useMemo(() => {
    const ativa = fila?.ativa ?? [];
    const itens = ativa.filter(
      (i) =>
        (!novas || !lote || i.loteId === lote) &&
        (!operadora || i.operadoraId === operadora) &&
        (!motivo || i.codigoGlosa === motivo) &&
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
      motivo: motivo ?? null,
    };
  }, [fila, operadora, corte, busca, prazo, lote, novas, motivo]);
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

function Rolagem({ children }: { children: ReactNode }) {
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

const LINHAS_ESQUELETO = [
  "l1",
  "l2",
  "l3",
  "l4",
  "l5",
  "l6",
  "l7",
  "l8",
  "l9",
  "l10",
  "l11",
  "l12",
];

/** Fila carregando: a forma do topo e da tabela, para a tela não pular quando os dados chegam. */
function EsqueletoFila() {
  const { erro } = useDados();
  if (erro) return null;
  return (
    <output aria-label="Carregando as glosas" className="block space-y-6">
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-12 w-full rounded-lg" />
      <div className="flex gap-2">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="space-y-0 overflow-hidden rounded-lg border">
        {LINHAS_ESQUELETO.map((n) => (
          <div key={n} className="flex items-center gap-6 border-b px-3 py-2.5 last:border-b-0">
            <Skeleton className="h-3.5 w-10" />
            <Skeleton className="h-3.5 flex-1" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        ))}
      </div>
    </output>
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
  to: "/glosas" | "/pagamentos";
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

/** Moldura: menu lateral, topo e a tela da rota. Na transição, só a coluna da tela troca. */
export function Shell() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { dinheiro } = useDados();
  const casa = useMatchRoute();
  const naRevisao = Boolean(casa({ to: "/glosas/$itemId" }));
  const nasGlosas = Boolean(casa({ to: "/glosas", fuzzy: true }));
  const emPagamentos = Boolean(casa({ to: "/pagamentos" }));

  const fecharMenu = () => setMenuAberto(false);

  const conteudoMenu = (
    <>
      <div className="flex items-center gap-2 px-1.5 py-1 text-sm font-semibold">
        <LogoRecursa className="size-6 shrink-0" />
        <span className="flex min-w-0 flex-col leading-tight">
          Recursa
          <span className="truncate text-xs font-normal text-muted-foreground">Clínica Modelo</span>
        </span>
      </div>
      <nav aria-label="Principal">
        <ul className="space-y-0.5">
          <Item
            ativo={nasGlosas}
            to="/glosas"
            onClick={fecharMenu}
            icone={<Receipt weight="duotone" className="size-4" aria-hidden="true" />}
          >
            Glosas
          </Item>
          <Item
            ativo={emPagamentos}
            to="/pagamentos"
            onClick={fecharMenu}
            icone={<MoneyWavy weight="duotone" className="size-4" aria-hidden="true" />}
          >
            Pagamentos
          </Item>
        </ul>
      </nav>
      {dinheiro ? (
        // O resultado do Pagamentos: clicar leva ao extrato que detalha este número.
        <Link
          to="/pagamentos"
          search={{}}
          onClick={fecharMenu}
          className="group mt-auto block rounded-lg border border-sidebar-border bg-background p-3 shadow-xs outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <p className="flex items-center text-xs text-muted-foreground">
            Recuperado
            <ChevronRight
              aria-hidden="true"
              className="ml-auto size-3.5 opacity-0 transition-opacity group-hover:opacity-100 motion-reduce:transition-none"
            />
          </p>
          {/* Verde só quando já há dinheiro de volta; zerado é estado neutro. */}
          <NumeroAnimado
            valor={dinheiro.recuperado}
            formatar={reais}
            className={cn(
              "mt-0.5 block text-xl font-semibold tabular-nums tracking-tight",
              dinheiro.recuperado > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          />
        </Link>
      ) : null}
    </>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
        <aside
          className="hidden w-52 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-3 md:flex"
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

        {/* Só esta coluna (topo + tela) troca na view transition (index.css). O topo vai junto:
            no desktop ele só existe na revisão, e fora do snapshot empurraria a tela 48px. */}
        <div
          className="flex min-w-0 flex-1 flex-col [contain:layout_paint]"
          style={{ viewTransitionName: "conteudo" }}
        >
          <header
            className={`h-12 shrink-0 items-center justify-between border-b bg-background px-3 md:px-5 ${
              naRevisao ? "flex" : "flex md:hidden"
            }`}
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
              {naRevisao ? null : (
                <span className="md:hidden">{emPagamentos ? "Pagamentos" : "Glosas"}</span>
              )}
            </span>
            {/* Na revisão, o topo é a barra dela (voltar, documentos, ↑↓): uma barra só. */}
            {naRevisao ? (
              <div id={ID_TOPO_REVISAO} className="flex min-w-0 flex-1 items-center" />
            ) : null}
          </header>

          <Outlet />
          {/* Toasts valem para todas as páginas do app. Posição fixa acima do rodapé da revisão,
              igual em toda rota: o toast não pula quando a tela troca (docs/plans/005). O Sonner já
              pausa o tempo com o mouse em cima, com o foco nele e com a aba escondida. */}
          <Toaster
            position="bottom-right"
            offset={{ bottom: 76, right: 20 }}
            gap={8}
            visibleToasts={3}
          />
        </div>
      </div>
    </TooltipProvider>
  );
}

/** /glosas: o topo com o dinheiro e a fila, com filtros na URL e navegação por teclado. */
export function TelaFila() {
  const { dinheiro, cache, ultimaAberta, fila, cliente, carregar } = useDados();
  const { ativa, itens, ordem: ordemFila, operadora, corte, busca, prazo, motivo } = useOrdem();
  // Com a tabela ordenada por coluna, J/K seguem a ordem da tela, não a da fila.
  const [idsTela, setIdsTela] = useState<string[] | null>(null);
  const ordem = useMemo(() => {
    if (!idsTela || idsTela.length !== ordemFila.length) return ordemFila;
    const porId = new Map(ordemFila.map((i) => [i.itemId, i]));
    const r = idsTela.flatMap((id) => porId.get(id) ?? []);
    return r.length === ordemFila.length ? r : ordemFila;
  }, [idsTela, ordemFila]);
  const { importar, lote, sem, novas } = rotaGlosas.useSearch();
  // Lote recusado nesta visita: se o painel fechar sem a correção, a fila lembra dele.
  const [recusado, setRecusado] = useState<{ arquivo: string; motivo: string } | null>(null);
  const resumoLote = lote && fila ? resumoLoteNaFila(fila, lote) : null;
  // Lote aceito nesta visita: só ele ganha o efeito de chegada (recarregar a página não repete).
  const [chegou, setChegou] = useState<string | null>(null);
  // Enquanto o lote é conferido, o modal some e a faixa já espia na tabela.
  const [importando, setImportando] = useState(false);
  const chegando = Boolean(lote && chegou === lote);
  const varrendo = importando || chegando;
  // A espera só termina quando a fila já marca o lote como chegando: a varredura não reinicia.
  useEffect(() => {
    if (chegando) setImportando(false);
  }, [chegando]);
  const caixaFila = useRef<HTMLDivElement>(null);
  const faixaLote = useRef<HTMLCanvasElement>(null);
  // A confirmação entra quando a crista da varredura chega ao pé da tela, onde ela fica.
  const [cristaNoPe, setCristaNoPe] = useState(false);
  useEffect(() => {
    if (importando) setCristaNoPe(false);
  }, [importando]);
  useVarredura(caixaFila, faixaLote, importando, chegando ? chegou : null, () =>
    setCristaNoPe(true),
  );
  // Entre a fila recarregar e o lote ir para a URL, o lote que está chegando já marca as novas.
  const loteNovo = lote ?? (importando ? chegou : null);
  const novos = useMemo(
    () => new Set(loteNovo ? ativa.filter((i) => i.loteId === loteNovo).map((i) => i.itemId) : []),
    [ativa, loteNovo],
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
    busca?: string | undefined;
    prazo?: number | undefined;
    importar?: boolean | undefined;
    lote?: string | undefined;
    novas?: boolean | undefined;
    sem?: number | undefined;
    motivo?: string | undefined;
  }) => void navigate({ search: (s) => ({ ...s, ...busca }), replace: true });
  const abrirImportar = () => filtrar({ importar: true });
  const ctxTopo = {
    ativa,
    itens,
    operadoras,
    lote: lote ?? null,
    f: { operadora: operadora ?? null, busca, prazo, motivo, novas: novas ?? false, corte },
    set: (p: Partial<Filtros>) =>
      filtrar({
        ...("operadora" in p ? { operadora: p.operadora ?? undefined } : {}),
        ...("busca" in p ? { busca: p.busca || undefined } : {}),
        ...("prazo" in p ? { prazo: p.prazo ?? undefined } : {}),
        ...("motivo" in p ? { motivo: p.motivo ?? undefined } : {}),
        ...("novas" in p ? { novas: p.novas || undefined } : {}),
      }),
    abrir,
    importar: abrirImportar,
  };

  if (!dinheiro) {
    return (
      <Rolagem>
        <EsqueletoFila />
      </Rolagem>
    );
  }

  // Protótipo (/variant): a fila no primeiro uso, no lugar do topo e da tabela.
  if (comVariante())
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
        <PrimeiroUsoVariantes
          onImportar={abrirImportar}
          importar={{
            cliente,
            onAceito: async (l) => {
              await carregar();
              filtrar({ lote: l.id, sem: l.semCorrespondencia || undefined });
            },
            onVerLote: (id) => filtrar({ lote: id, sem: undefined }),
          }}
        />
      </Rolagem>
    );

  return (
    <Rolagem>
      <SoltarNaFila
        ativo={!importar}
        onSoltar={(f) => {
          entregarArquivos(f);
          abrirImportar();
        }}
      />
      <PainelImportar
        aberto={importar ?? false}
        onFechar={() => filtrar({ importar: undefined })}
        onVerLote={(id) => filtrar({ importar: undefined, lote: id, sem: undefined })}
        onConferindo={setImportando}
        onRejeitado={setRecusado}
        onChegando={(id) => {
          // Com ressalva, a espera já tinha acabado: religa para as novas entrarem em esqueleto.
          setChegou(id);
          setImportando(true);
        }}
        onAceito={(l) => {
          setRecusado(null);
          setChegou(l.id);
          filtrar({
            importar: undefined,
            lote: l.id,
            novas: undefined,
            sem: l.semCorrespondencia || undefined,
          });
        }}
      />

      <TopoGlosas {...ctxTopo} />

      <section aria-label="Glosas para recorrer" className="space-y-3">
        <BuscaGlosas {...ctxTopo} />

        {/* O que ficou para trás de uma importação: some quando resolvido ou dispensado. */}
        {recusado && !importar ? (
          <Pendencia
            icone={<FileX aria-hidden="true" />}
            frase={`${recusado.arquivo} foi recusado: ${recusado.motivo.toLowerCase()}.`}
            verbo={{
              rotulo: "Importar corrigido",
              icone: <UploadIcon aria-hidden="true" />,
              agir: abrirImportar,
            }}
            onDispensar={() => setRecusado(null)}
          />
        ) : null}
        {lote && sem && resumoLote && !varrendo ? (
          <Pendencia
            icone={<SearchX aria-hidden="true" />}
            frase={`${sem} ${sem === 1 ? "linha" : "linhas"} do demonstrativo${resumoLote.operadoraId ? ` da ${rotuloOperadora(resumoLote.operadoraId)}` : ""} não ${sem === 1 ? "bate" : "batem"} com nenhuma guia. Podem ser glosas fora da fila.`}
            verbo={{
              rotulo: "Cobrar",
              icone: <Copy aria-hidden="true" />,
              copiar: `No demonstrativo do lote ${lote}, ${sem} ${sem === 1 ? "linha não corresponde" : "linhas não correspondem"} a nenhuma guia que enviamos. Podem conferir e nos informar as guias certas? Obrigado.`,
            }}
            onDispensar={() => filtrar({ sem: undefined })}
          />
        ) : null}

        {/* Lote recém-importado: um brilho passa pela tabela e as glosas novas entram uma a uma. */}
        <div
          ref={caixaFila}
          className={cn("relative", varrendo && "fila-chegando overflow-hidden rounded-lg")}
        >
          {varrendo ? <canvas ref={faixaLote} className="lote-faixa" /> : null}

          <Tabela
            itens={itens}
            corte={corte}
            onAbrir={abrir}
            // Hover só lê o que já existe; o clique (pointerdown) já começa a gerar.
            onIntencao={() => void cache.aquecer()}
            onPressionar={(i) => void cache.abrir(i.itemId)}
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
                    filtrar({
                      operadora: undefined,
                      busca: undefined,
                      prazo: undefined,
                      motivo: undefined,
                      novas: undefined,
                    })
                  }
                />
              )
            }
          />
        </div>
      </section>

      {/* Confirmação do lote: flutua no pé da tela, sem empurrar a tabela durante a varredura. */}
      {resumoLote && (!varrendo || cristaNoPe) ? (
        <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center">
          <AvisoLote
            key={lote}
            resumo={resumoLote}
            semCorrespondencia={sem ?? 0}
            soNovas={novas ?? false}
            onSoNovas={(sim) => filtrar({ novas: sim || undefined })}
          />
        </div>
      ) : null}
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

  // Link aberto direto: a fila ainda está chegando. Mostra a forma da revisão, sem spinner.
  if (!fila) return <EsqueletoPaginaRevisao />;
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
  return <PaginaPagamentos />;
}

/**
 * Arrastar um arquivo para cima da fila mostra "Solte para importar"; soltar abre o Importar já
 * com ele. Só reage a arquivos (não a texto ou links arrastados).
 */
function SoltarNaFila({ ativo, onSoltar }: { ativo: boolean; onSoltar: (f: File[]) => void }) {
  const [sobre, setSobre] = useState(false);
  const soltarRef = useRef(onSoltar);
  soltarRef.current = onSoltar;
  useEffect(() => {
    if (!ativo) {
      setSobre(false);
      return;
    }
    let dentro = 0;
    const temArquivo = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    const entrar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      dentro++;
      setSobre(true);
    };
    const sair = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      dentro = Math.max(0, dentro - 1);
      if (dentro === 0) setSobre(false);
    };
    const passar = (e: DragEvent) => {
      if (temArquivo(e)) e.preventDefault();
    };
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      e.preventDefault();
      dentro = 0;
      setSobre(false);
      const f = [...(e.dataTransfer?.files ?? [])];
      if (f.length > 0) soltarRef.current(f);
    };
    window.addEventListener("dragenter", entrar);
    window.addEventListener("dragleave", sair);
    window.addEventListener("dragover", passar);
    window.addEventListener("drop", soltar);
    return () => {
      window.removeEventListener("dragenter", entrar);
      window.removeEventListener("dragleave", sair);
      window.removeEventListener("dragover", passar);
      window.removeEventListener("drop", soltar);
    };
  }, [ativo]);
  if (!sobre) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-background/70 p-6 backdrop-blur-[2px]"
    >
      <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-primary bg-background px-10 py-8 text-center shadow-lg">
        <UploadIcon className="size-6 text-primary" aria-hidden="true" />
        <p className="text-sm font-medium">Solte para importar o lote</p>
        <p className="text-xs text-muted-foreground">XML TISS e demonstrativo .json</p>
      </div>
    </div>
  );
}

/** "Importar lote": modal sobre a fila. Lote aceito fecha o painel e marca as glosas novas. */
function PainelImportar({
  aberto,
  onFechar,
  onAceito,
  onVerLote,
  onConferindo,
  onRejeitado,
  onChegando,
}: {
  onChegando?: (loteId: string) => void;
  aberto: boolean;
  onFechar: () => void;
  onAceito: (lote: { id: string; semCorrespondencia: number }) => void;
  onVerLote: (loteId: string) => void;
  onConferindo?: (sim: boolean) => void;
  onRejeitado?: (r: { arquivo: string; motivo: string }) => void;
}) {
  const { cliente, carregar } = useDados();
  // Conferindo: o modal fica montado, mas transparente, para a fila aparecer (data-importando).
  useEffect(() => {
    if (!aberto) delete document.documentElement.dataset.importando;
  }, [aberto]);
  useEffect(
    () => () => {
      delete document.documentElement.dataset.importando;
    },
    [],
  );
  const avisar = onConferindo
    ? (sim: boolean) => {
        if (sim) document.documentElement.dataset.importando = "";
        else delete document.documentElement.dataset.importando;
        // Aceito, quem fecha a espera é a fila (quando marca o lote); recusado, fecha aqui.
        if (sim) onConferindo(true);
        else if (aberto) onConferindo(false);
      }
    : undefined;
  const props = {
    cliente,
    onConferindo: avisar,
    onRejeitado,
    onAceito: async (l: { id: string; semCorrespondencia: number }) => {
      // Marca o lote antes dos dados chegarem: as glosas novas já entram em esqueleto.
      onChegando?.(l.id);
      await carregar();
      onAceito(l);
    },
    onVerLote,
  };
  return (
    <Dialog open={aberto} onOpenChange={(v) => (v ? null : onFechar())}>
      <DialogContent className="flex max-h-[min(40rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        {/* Remonta a cada abertura: o modal sempre começa vazio. */}
        {aberto ? (
          <Upload {...props} />
        ) : (
          <DialogTitle className="sr-only">Importar lote</DialogTitle>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Quanto a confirmação fica na tela antes de sair sozinha (pausa com o mouse ou o foco nela). */
const PILULA_MS = 5000;

/**
 * Confirmação do lote importado: deu certo, quantas glosas entraram e "Ver elas". Entra subindo
 * do pé da tela quando a varredura chega lá e sai pelo mesmo caminho depois de PILULA_MS; o anel
 * em volta do fechar mostra esse tempo. Com "Ver elas" ligado ela fica, porque é o caminho de
 * volta para a fila toda.
 */
function AvisoLote({
  resumo,
  semCorrespondencia: n,
  soNovas,
  onSoNovas,
}: {
  resumo: ResumoLoteNaFila;
  semCorrespondencia: number;
  soNovas: boolean;
  onSoNovas: (sim: boolean) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const [segura, setSegura] = useState(false);
  // Monta fechada e abre no quadro seguinte, para a transição de entrada acontecer.
  useEffect(() => {
    const q = requestAnimationFrame(() => setAberta(true));
    return () => cancelAnimationFrame(q);
  }, []);
  useEffect(() => {
    if (!aberta || segura || soNovas) return;
    const t = setTimeout(() => setAberta(false), PILULA_MS);
    return () => clearTimeout(t);
  }, [aberta, segura, soNovas]);

  const operadora = resumo.operadoraId ? ` da ${rotuloOperadora(resumo.operadoraId)}` : "";
  const glosas =
    resumo.glosas === 0
      ? "nenhuma glosa nova"
      : `${resumo.glosas} ${resumo.glosas === 1 ? "glosa nova" : "glosas novas"}`;
  const fechar = () => setAberta(false);
  return (
    <output
      data-aberta={aberta}
      inert={!aberta}
      onPointerEnter={() => setSegura(true)}
      onPointerLeave={() => setSegura(false)}
      onFocus={() => setSegura(true)}
      onBlur={() => setSegura(false)}
      className="pilula-lote pointer-events-auto flex min-h-11 items-center gap-3 rounded-full bg-foreground py-1.5 pr-2 pl-4 text-corpo text-background shadow-lg"
    >
      <Check aria-hidden="true" className="size-4 shrink-0 opacity-80" />
      <p>
        Lote{operadora} importado
        <span className="opacity-70"> · {glosas}</span>
        {n > 0 ? (
          <span className="opacity-70">
            {" "}
            · {n} {n === 1 ? "linha" : "linhas"} do demonstrativo sem guia
          </span>
        ) : null}
      </p>
      {resumo.glosas > 0 ? (
        <button
          type="button"
          onClick={() => onSoNovas(!soNovas)}
          className="shrink-0 rounded-full bg-background px-3 py-1 font-medium text-foreground outline-none hover:bg-background/90 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {soNovas ? "Ver todas" : "Ver elas"}
        </button>
      ) : null}
      <button
        type="button"
        aria-label="Fechar confirmação do lote"
        onClick={fechar}
        className="relative grid size-7 shrink-0 place-items-center rounded-full text-background/80 outline-none hover:text-background focus-visible:ring-2 focus-visible:ring-ring"
      >
        {soNovas ? null : (
          // O tempo até sair: o anel se apaga em PILULA_MS e para junto com o relógio.
          <svg aria-hidden="true" viewBox="0 0 28 28" className="absolute inset-0 -rotate-90">
            <circle
              cx="14"
              cy="14"
              r="12.5"
              fill="none"
              strokeWidth="1.5"
              className="stroke-background/15"
            />
            <circle
              cx="14"
              cy="14"
              r="12.5"
              fill="none"
              strokeWidth="1.5"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              className="pilula-anel stroke-background/70"
              style={{
                animationDuration: `${PILULA_MS}ms`,
                animationPlayState: aberta && !segura ? "running" : "paused",
              }}
            />
          </svg>
        )}
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </output>
  );
}

/**
 * Pendência de uma importação: uma frase, um verbo e dispensar. Verbo com `agir` faz a ação
 * (ex.: abrir o Importar); com `copiar`, copia a mensagem para a operadora (Cobrar).
 */
function Pendencia({
  icone,
  frase,
  verbo,
  onDispensar,
}: {
  icone: ReactNode;
  frase: string;
  verbo: { rotulo: string; icone: ReactNode; agir?: () => void; copiar?: string };
  onDispensar: () => void;
}) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
      <IconTile size="xs">{icone}</IconTile>
      <p className="min-w-0 flex-1 text-corpo">{frase}</p>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          verbo.agir?.();
          if (verbo.copiar) {
            void navigator.clipboard?.writeText(verbo.copiar);
            setCopiada(true);
          }
        }}
      >
        {copiada ? <Check aria-hidden="true" /> : verbo.icone}
        {copiada ? "Mensagem copiada" : verbo.rotulo}
      </Button>
      <Button size="icon-xs" variant="ghost" aria-label="Dispensar" onClick={onDispensar}>
        <X aria-hidden="true" />
      </Button>
    </div>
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
        <EmptyDescription>
          Mude a busca ou os filtros, ou volte a ver a fila inteira.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onClick={onLimpar}>
          Limpar filtros
        </Button>
      </EmptyContent>
    </Empty>
  );
}
