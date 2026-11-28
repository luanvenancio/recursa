import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ArrowLeft, ChevronDown, ChevronUp, PanelRight } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import type { Cliente, ItemFila, Recurso } from "../../api";
import { teclaMod, useAtalhos } from "../../atalhos";
import { formatarReais, rotuloOperadora } from "../../modelo-fila";
import { percentual } from "../../modelo-pagamentos";
import type { Aberto } from "../../recursos-cache";
import { motivoDe } from "../motivos";
import { Conferencia } from "./Conferencia";
import { EditorJustificativa } from "./EditorJustificativa";
import { type LetraAprovar, partesAprovar } from "./aprovar-variantes";
import { Chance, Moeda, Prazo } from "./comuns";
import {
  type FatoCitavel,
  type Segmento,
  numerosSemFonte,
  referenciaDoValor,
  referenciasDe,
  refsUsadas,
  tamanho,
} from "./justificativa";
import { divergenciaSimulada, perguntasDe } from "./perguntas";
import {
  type Checagem,
  LIMITE_JUSTIFICATIVA,
  checarRecurso,
  falhas,
  procedimentoDe,
  provasDe,
  retornoEsperado,
} from "./regras";
import { AvisoAnterior, type ItemParaEnviar, Resposta } from "./revisao";
import { useRevisao } from "./useRevisao";

/**
 * Página de revisão do recurso, com o humano no loop. Uma coluna, na ordem do trabalho:
 * entender a glosa (cabeçalho), conferir (perguntas), escrever (a justificativa, que é o texto
 * enviado) e aprovar. O que a faturista aprova é o que a API valida, grava e envia.
 */
function Propriedade({
  rotulo,
  children,
  className,
}: {
  rotulo: string;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("mt-0.5 text-destaque font-medium", className)}>{children}</dd>
    </div>
  );
}

/** Uma falha de checagem dita como o que está errado, não como a regra que deveria valer. */
function tituloDaFalha(c: Checagem, tamanhoAtual: number): string {
  if (c.id === "prazo") return "O prazo de recurso já passou";
  if (c.id === "justificativa") {
    return `Justificativa com ${tamanhoAtual} caracteres, limite de ${LIMITE_JUSTIFICATIVA}`;
  }
  if (c.id === "chaves") return "Falta a guia ou o item entre os fatos do recurso";
  return c.rotulo;
}

export function PaginaRevisao({
  item,
  cliente,
  fila,
  simularDivergencia,
  onAbrir,
  onVoltar,
  onRespondido,
  lateral,
  abrir,
  pronto: recursoPronto,
  aoEnviar,
  onPreparar,
  aprovar = "a",
}: {
  /** Protótipo (/lab/versoes): versão da parte de aprovação. */
  aprovar?: LetraAprovar | undefined;
  item: ItemFila;
  cliente: Cliente;
  /** Glosas na ordem da tabela. */
  fila: ItemFila[];
  /** Liga uma divergência de exemplo (campo obrigatório ausente na guia). */
  simularDivergencia: boolean;
  onAbrir: (i: ItemFila) => void;
  onVoltar: () => void;
  onRespondido: () => void;
  /** Cache de recursos (app principal): a revisão abre pronta quando já há recurso. */
  abrir?: ((itemId: string) => Promise<Aberto>) | undefined;
  pronto?: ((itemId: string) => Recurso | undefined) | undefined;
  aoEnviar?: ((itemId: string) => void) | undefined;
  /** Chamado com a próxima glosa quando a atual fica pronta, para ela já vir montada. */
  onPreparar?: ((i: ItemFila) => void) | undefined;
  /** Protótipo (/lab): painel à direita com o documento de origem, destacando o fato ativo. */
  lateral?:
    | ((a: {
        fatos: FatoCitavel[];
        ativa: string[];
        item: ItemFila;
        realce: string | null;
        onRealce: (id: string | null) => void;
        onAtivar: (id: string) => void;
      }) => ReactNode)
    | undefined;
}) {
  const r = useRevisao({
    cliente,
    item,
    fila,
    onAbrir,
    onRespondido,
    abrir,
    pronto: recursoPronto,
    aoEnviar,
  });
  const { fase, recurso, proxima, anteriorNaFila, posicao } = r;
  const [iniciais, setIniciais] = useState<Segmento[] | null>(null);
  const [segs, setSegs] = useState<Segmento[]>([]);
  const [provasOk, setProvasOk] = useState(false);
  const [ativa, setAtiva] = useState<string[]>([]);
  const [realce, setRealce] = useState<string | null>(null);
  const recursoId = recurso?.id ?? null;

  // Enquanto a faturista revisa esta, a próxima da fila já é montada.
  const proximaId = proxima?.itemId ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando a atual fica pronta
  useEffect(() => {
    if (recursoId && proxima) onPreparar?.(proxima);
  }, [recursoId, proximaId]);
  // Painel de documentos: fechado por padrão, lembra a última escolha da pessoa.
  const [painelAberto, setPainelAberto] = useState(
    () => localStorage.getItem("recursa:painel-documentos") === "aberto",
  );
  const alternarPainel = () =>
    setPainelAberto((v) => {
      localStorage.setItem("recursa:painel-documentos", v ? "fechado" : "aberto");
      return !v;
    });

  const fatos: FatoCitavel[] = [
    ...(recurso?.fatos ?? []),
    ...(simularDivergencia && recurso ? [divergenciaSimulada(item.guiaNumero)] : []),
  ];

  // Cada glosa começa com a justificativa que o LlmPort sugeriu; o que a faturista faz depois é dela.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só reinicia quando troca de recurso
  useEffect(() => {
    const inicial = recurso ? recurso.justificativa : null;
    setIniciais(inicial);
    setSegs(inicial ?? []);
    setProvasOk(false);
    setAtiva([]);
  }, [recursoId]);

  const procedimento = procedimentoDe(fatos) ?? "—";
  const guiaCurta = item.guiaNumero.split("-").at(-1) ?? item.guiaNumero;
  const provas = provasDe(item.codigoGlosa);
  const perguntas = perguntasDe({ item, fatos, formatar: formatarReais });
  // "Ver na conferência" só vale para fatos que têm uma pergunta lá.
  const fontesComLinha = new Set(perguntas.flatMap((q) => (q.fonteId ? [q.fonteId] : [])));
  const guiaComErro = perguntas.find((q) => q.id === "guia" && q.marca === "atencao");

  const citaveis = fatos.filter((f) => f.tipo !== "regra");
  const valor = referenciaDoValor(citaveis, item.valorGlosado, formatarReais);
  const base = referenciasDe(citaveis);
  const oferecidas = [
    ...base.filter((o) => o.tipo !== "clausula"),
    ...(valor ? [valor] : []),
    ...base.filter((o) => o.tipo === "clausula"),
  ];

  const total = tamanho(segs);
  // Só entram as checagens que o sistema faz de verdade.
  const checagens = recurso
    ? checarRecurso(item, recurso, { justificativaLonga: false, tamanhoTotal: total }).filter(
        (c) => !c.simulada,
      )
    : [];
  const reprovadas = falhas(checagens);
  const numeros = numerosSemFonte(segs);
  const nRefs = new Set(refsUsadas(segs)).size;
  const chavesOk = checagens.some((c) => c.id === "chaves" && c.ok);

  // O que está feito vira chip; o que falta vira lista. Prazo e tamanho só aparecem quando
  // falham: quando estão bem, o cabeçalho e o contador já dizem.
  const itens: ItemParaEnviar[] = [
    ...reprovadas.map(
      (c): ItemParaEnviar => ({
        id: c.id,
        estado: "erro",
        titulo: tituloDaFalha(c, total),
        detalhe: c.comoCorrigir ?? c.detalhe,
      }),
    ),
    ...(chavesOk
      ? [
          {
            id: "chaves",
            estado: "ok" as const,
            titulo: "Guia e item casados com o demonstrativo",
          },
        ]
      : []),
    numeros.length > 0
      ? {
          id: "texto",
          estado: "alerta",
          titulo: `${numeros.length} ${numeros.length === 1 ? "número" : "números"} sem fonte no texto`,
          detalhe: `Sublinhado em âmbar (${numeros.join(", ")}). Troque por um fato ou confira.`,
        }
      : nRefs > 0
        ? { id: "texto", estado: "ok", titulo: "Todo fato do texto tem fonte" }
        : {
            id: "texto",
            estado: "erro",
            titulo: "O texto não cita nenhum fato",
            detalhe: "Insira ao menos um fato com / para o recurso ter fonte.",
          },
    ...(guiaComErro
      ? [
          {
            id: "guia",
            estado: "alerta" as const,
            titulo: "Erro na guia da clínica",
            detalhe: `${guiaComErro.evidencia} A operadora pode ter razão.`,
          },
        ]
      : []),
    {
      id: "provas",
      estado: provasOk ? "ok" : "pendente",
      titulo: provasOk ? "Provas em mãos" : "Confirmo que tenho as provas em mãos",
      detalhe: provas.join(" · "),
      controleId: "provas-em-maos",
      controle: (
        <Checkbox
          id="provas-em-maos"
          checked={provasOk}
          onCheckedChange={(v) => setProvasOk(v === true)}
        />
      ),
      aoDesfazer: () => setProvasOk(false),
    },
  ];
  const podeAprovar = () => recurso !== null && r.aguardando && fase.tipo !== "enviando";
  const bloqueios = itens.filter((i) => i.estado === "erro" || i.estado === "pendente").length;
  const pronto = bloqueios === 0;

  useAtalhos({
    j: () => proxima && r.ir(proxima),
    k: () => anteriorNaFila && r.ir(anteriorNaFila),
    Escape: onVoltar,
    "mod+Enter": () => {
      if (recurso && pronto && podeAprovar()) void r.aprovarEEnviar(recurso, segs, proxima);
    },
  });

  // Com o painel de documentos numa tela larga, toda citação clicada abre a fonte nele.
  const comPainel = () => lateral !== undefined && window.matchMedia("(min-width: 1024px)").matches;
  const aoCampo = (id: string | null) => {
    if (id !== null && comPainel()) {
      setPainelAberto(true);
      setAtiva([id]);
      return;
    }
    setAtiva((a) => (id === null || a.includes(id) ? [] : [id]));
  };
  const aoVerFonte = (id: string) => {
    setAtiva([id]);
    if (comPainel()) {
      setPainelAberto(true);
      return;
    }
    // Quem pediu menos movimento recebe a rolagem direta, sem animação.
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      document
        .getElementById("conferencia")
        ?.scrollIntoView({ block: "center", behavior: semMovimento ? "auto" : "smooth" }),
    );
  };

  const cabecalho = (
    <header className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-corpo text-muted-foreground">
          {rotuloOperadora(item.operadoraId)} · Guia {guiaCurta} · Procedimento {procedimento}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          <Moeda centavos={item.valorGlosado} />
          <span className="sr-only"> glosados</span>
        </h1>
        <p className="text-destaque text-muted-foreground">
          Glosa {item.codigoGlosa} · {motivoDe(item.codigoGlosa)}
        </p>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        <Propriedade rotulo="Prazo">
          <Prazo dias={item.diasRestantes} />
        </Propriedade>
        <Propriedade rotulo="Retorno esperado">
          <Moeda centavos={retornoEsperado(item)} /> · <Chance chance={item.chance} rotulo />
        </Propriedade>
      </dl>
    </header>
  );

  const justificativa = (
    <section aria-labelledby="texto-recurso" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="texto-recurso" className="text-sm font-semibold">
          Justificativa para a operadora
        </h2>
        <span
          className={cn(
            "text-xs tabular-nums text-muted-foreground",
            total > LIMITE_JUSTIFICATIVA && "font-medium text-destructive",
          )}
        >
          {total}/{LIMITE_JUSTIFICATIVA}
        </span>
      </div>
      {iniciais ? (
        <EditorJustificativa
          key={recursoId}
          iniciais={iniciais}
          fatos={fatos}
          oferecidas={oferecidas}
          fontesComLinha={fontesComLinha}
          ativa={ativa}
          onMudar={setSegs}
          onVerFonte={aoVerFonte}
          {...(lateral ? { realce, onRealce: setRealce } : {})}
        />
      ) : null}
    </section>
  );

  const textoTaxa = (
    <p className="min-w-0 flex-1 basis-48 text-xs tabular-nums text-muted-foreground">
      {pronto ? "" : `${bloqueios} ${bloqueios === 1 ? "pendente" : "pendentes"} · `}
      Se for pago, taxa de êxito de {percentual(item.taxaExito)}, só sobre o valor pago.
    </p>
  );
  const partes = partesAprovar(aprovar, itens, textoTaxa);

  const corpo = (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-8 tabular-nums">
      {cabecalho}
      {partes.topo}
      <Conferencia
        perguntas={perguntas}
        ativa={ativa}
        onCampo={aoCampo}
        {...(lateral ? { realce, onRealce: setRealce } : {})}
      />
      {justificativa}
      {partes.fim}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-5 py-2.5">
        <Button variant="ghost" size="sm" onClick={onVoltar}>
          <ArrowLeft data-icon="inline-start" />
          Glosas
        </Button>
        {posicao >= 0 ? (
          <p className="text-xs tabular-nums text-muted-foreground">
            {posicao + 1} de {fila.length}
          </p>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          {lateral ? (
            <Button
              size="sm"
              variant={painelAberto ? "secondary" : "ghost"}
              aria-pressed={painelAberto}
              aria-controls="painel-documentos"
              className="mr-1 hidden lg:inline-flex"
              onClick={alternarPainel}
            >
              <PanelRight data-icon="inline-start" />
              Documentos
            </Button>
          ) : null}
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Glosa anterior"
            aria-keyshortcuts="K"
            title="Glosa anterior (K)"
            disabled={!anteriorNaFila}
            onClick={() => anteriorNaFila && r.ir(anteriorNaFila)}
          >
            <ChevronUp />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Próxima glosa"
            aria-keyshortcuts="J"
            title="Próxima glosa (J)"
            disabled={!proxima}
            onClick={() => proxima && r.ir(proxima)}
          >
            <ChevronDown />
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <ScrollArea className="min-h-0 flex-1">
          <div className="mx-auto max-w-3xl space-y-4 px-6 pt-5">
            {r.anterior && fase.tipo !== "respondido" ? (
              <AvisoAnterior registro={r.anterior} />
            ) : null}
            {fase.tipo === "montando" ? (
              <output className="block text-corpo text-muted-foreground">
                Montando o recurso…
              </output>
            ) : null}
            {fase.tipo === "erro" ? (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 p-3 text-corpo text-destructive"
              >
                {fase.mensagem}
              </p>
            ) : null}
            {r.recusa ? (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 p-3 text-corpo text-destructive"
              >
                Não foi possível aprovar. {r.recusa}
              </p>
            ) : null}
            {fase.tipo === "respondido" ? <Resposta fase={fase} /> : null}
          </div>
          {recurso && fase.tipo !== "respondido" ? corpo : null}
        </ScrollArea>
        {lateral && painelAberto && recurso && fase.tipo !== "respondido" ? (
          <aside
            id="painel-documentos"
            aria-label="Documentos"
            className="hidden w-[min(44%,560px)] shrink-0 border-l bg-muted/30 lg:block"
          >
            {lateral({
              fatos,
              ativa,
              item,
              realce,
              onRealce: setRealce,
              onAtivar: (id) => setAtiva([id]),
            })}
          </aside>
        ) : null}
      </div>

      <footer className="shrink-0 bg-background flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t px-5 py-3">
        {recurso && r.aguardando ? (
          <>
            {partes.rodape}
            <Button
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={fase.tipo === "enviando" || !pronto}
              onClick={() => void r.aprovarEEnviar(recurso, segs, proxima)}
            >
              {fase.tipo === "enviando"
                ? "Enviando…"
                : `Aprovar e enviar ${formatarReais(item.valorGlosado)}`}
              {fase.tipo !== "enviando" ? (
                <Kbd sobrePrimario className="ml-1 hidden sm:inline-flex">
                  {teclaMod}↵
                </Kbd>
              ) : null}
            </Button>
          </>
        ) : (
          <Button variant="outline" className="ml-auto" onClick={onVoltar}>
            Voltar às glosas
          </Button>
        )}
      </footer>
    </div>
  );
}
