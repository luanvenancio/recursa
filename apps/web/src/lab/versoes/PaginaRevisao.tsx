import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Cliente, ItemFila, Recurso } from "../../api";
import { teclaMod, useAtalhos } from "../../atalhos";
import { type Enviado, avisarEnviado } from "../../aviso-enviado";
import { formatarReais } from "../../modelo-fila";
import type { Aberto } from "../../recursos-cache";
import { Conferencia } from "./Conferencia";
import { EditorJustificativa } from "./EditorJustificativa";
import { BarraRevisao, CabecalhoRevisao } from "./cabecalho-revisao";
import { TituloSecao } from "./comuns";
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
import { type Checagem, LIMITE_JUSTIFICATIVA, checarRecurso, falhas, provasDe } from "./regras";
import { AntesDeAprovar, type ItemParaEnviar, oQueFalta } from "./revisao";
import { useRevisao } from "./useRevisao";

/**
 * Página de revisão do recurso, com o humano no loop. Uma coluna, na ordem do trabalho:
 * entender a glosa (cabeçalho), conferir (perguntas), escrever (a justificativa, que é o texto
 * enviado) e aprovar (só o que falta, e as provas, que terminam no selo). O rodapé tem só o
 * botão e diz o que falta. O que a faturista aprova é o que a API valida, grava e envia; o
 * envio vira o toast "Recurso enviado" e o resultado fica em Pagamentos.
 */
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
}: {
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
  const { fase, recurso, proxima, anteriorNaFila } = r;
  // Aviso "Recurso enviado". O envio devolve só o pagamento; a glosa que saiu é
  // guardada no clique e vira aviso quando a API confirma. Com próxima, a próxima abre; na
  // última da lista, a tela volta para a fila (o resultado é de Pagamentos, não desta tela).
  const saindo = useRef<Enviado | null>(null);
  useEffect(() => {
    if (r.anterior && saindo.current) {
      avisarEnviado(saindo.current);
      saindo.current = null;
    }
  }, [r.anterior]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando a fase muda
  useEffect(() => {
    if (fase.tipo === "respondido" && saindo.current) {
      avisarEnviado(saindo.current);
      saindo.current = null;
      onVoltar();
    }
  }, [fase.tipo]);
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
  // O editor recebe o texto direto do recurso, não de um estado copiado num efeito: ao passar
  // para a próxima glosa, o editor novo nascia com o texto da anterior (o efeito só rodava
  // depois) e o Tiptap só lê o conteúdo ao ser criado.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só reinicia quando troca de recurso
  useEffect(() => {
    setSegs(recurso ? recurso.justificativa : []);
    setProvasOk(false);
    setAtiva([]);
  }, [recursoId]);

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
    },
  ];
  const podeAprovar = () => recurso !== null && r.aguardando && fase.tipo !== "enviando";
  const bloqueios = itens.filter((i) => i.estado === "erro" || i.estado === "pendente").length;
  const pronto = bloqueios === 0;
  const enviar = () => {
    if (!recurso) return;
    saindo.current = item;
    void r.aprovarEEnviar(recurso, segs, proxima);
  };

  useAtalhos({
    j: () => proxima && r.ir(proxima),
    k: () => anteriorNaFila && r.ir(anteriorNaFila),
    Escape: onVoltar,
    "mod+Enter": () => {
      if (recurso && pronto && podeAprovar()) enviar();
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

  const editor = recurso ? (
    <EditorJustificativa
      key={recurso.id}
      iniciais={recurso.justificativa}
      fatos={fatos}
      oferecidas={oferecidas}
      fontesComLinha={fontesComLinha}
      ativa={ativa}
      onMudar={setSegs}
      onVerFonte={aoVerFonte}
      {...(lateral ? { realce, onRealce: setRealce } : {})}
    />
  ) : null;

  const corpo = (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-8 tabular-nums">
      <CabecalhoRevisao item={item} />
      <Conferencia
        perguntas={perguntas}
        ativa={ativa}
        onCampo={aoCampo}
        {...(lateral ? { realce, onRealce: setRealce } : {})}
      />
      <section aria-labelledby="texto-recurso" className="space-y-2.5">
        <TituloSecao
          id="texto-recurso"
          direita={
            <span
              className={cn(
                "text-xs tabular-nums text-muted-foreground",
                total > LIMITE_JUSTIFICATIVA && "font-medium text-destructive",
              )}
            >
              {total}/{LIMITE_JUSTIFICATIVA}
            </span>
          }
        >
          Justificativa para a operadora
        </TituloSecao>
        {editor}
      </section>
      <AntesDeAprovar key={recursoId} itens={itens} provas={provas} onProvas={setProvasOk} />
    </div>
  );

  const painel =
    lateral && painelAberto && recurso && fase.tipo !== "respondido" ? (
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
    ) : null;

  const barra = (
    <BarraRevisao
      onVoltar={onVoltar}
      anterior={anteriorNaFila ? () => r.ir(anteriorNaFila) : null}
      proxima={proxima ? () => r.ir(proxima) : null}
      documentos={lateral ? { aberto: painelAberto, onAlternar: alternarPainel } : null}
    />
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Uma barra só. O resultado do envio não entra aqui: é de Pagamentos. */}
      {barra}

      <div className="flex min-h-0 flex-1">
        <ScrollArea className="min-h-0 flex-1">
          {fase.tipo === "montando" ? <EsqueletoRevisao item={item} /> : null}
          {fase.tipo === "erro" || r.recusa ? (
            <div className="mx-auto max-w-3xl space-y-4 px-6 pt-5">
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
            </div>
          ) : null}
          {/* Depois da última glosa da lista a tela volta para a fila (efeito acima). */}
          {recurso && fase.tipo !== "respondido" ? corpo : null}
        </ScrollArea>
        {painel}
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t bg-background px-5 py-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          {recurso && r.aguardando && !pronto ? oQueFalta(itens) : ""}
        </p>
        {recurso && fase.tipo !== "respondido" ? (
          <Button
            aria-keyshortcuts="Control+Enter Meta+Enter"
            disabled={fase.tipo === "enviando" || !pronto || !podeAprovar()}
            onClick={enviar}
          >
            {fase.tipo === "enviando" ? "Enviando…" : "Aprovar e enviar"}
            {fase.tipo !== "enviando" ? (
              <Kbd className="ml-1 hidden bg-primary-foreground/15 text-primary-foreground/80 sm:inline-flex">
                {teclaMod}↵
              </Kbd>
            ) : null}
          </Button>
        ) : (
          <Button variant="outline" className="ml-auto" onClick={onVoltar}>
            Voltar às glosas
          </Button>
        )}
      </footer>
    </div>
  );
}

/**
 * Enquanto o recurso é montado (geração sem cache pode levar alguns segundos): o cabeçalho
 * já é conhecido pela fila; conferência e justificativa aparecem como blocos no lugar final,
 * para a tela não pular quando o texto chega. Nada de streaming: o texto só aparece validado.
 */
function EsqueletoRevisao({ item }: { item?: ItemFila | undefined }) {
  return (
    <div
      className="mx-auto max-w-3xl space-y-8 px-6 py-8"
      aria-busy="true"
      aria-label="Montando o recurso"
    >
      {item ? (
        <CabecalhoRevisao item={item} />
      ) : (
        <div className="space-y-3">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
      )}
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
      <section className="space-y-2.5">
        <Skeleton className="h-4 w-52" />
        <div className="space-y-2 rounded-lg border p-4">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </section>
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-28 w-full rounded-lg" />
      </div>
    </div>
  );
}

/** Página de revisão inteira em skeleton (link aberto direto, antes da fila chegar). */
export function EsqueletoPaginaRevisao() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-[57px] shrink-0 items-center justify-between border-b px-5">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <EsqueletoRevisao />
      </div>
      <footer className="flex shrink-0 items-center justify-end border-t px-5 py-3">
        <Skeleton className="h-9 w-40" />
      </footer>
    </div>
  );
}
