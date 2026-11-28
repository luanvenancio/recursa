import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperSeparator,
} from "@/components/reui/stepper";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { ItemParaEnviar } from "./revisao";

/**
 * PROTÓTIPO DESCARTÁVEL. Versões da parte de aprovação da revisão, trocadas por ?aprovar=.
 * Base: uma etapa por vez, com o stepper do ReUI. O que muda é como a decisão atual chama
 * atenção: cartão destacado ao lado do trilho, cartão elevado dentro do quadro, ou foco
 * grande abaixo de um stepper horizontal. D é a referência sem stepper.
 */
export type LetraAprovar = "a" | "b" | "c" | "d" | "e";
/** Como o progresso aparece no cartão de decisão (todas partem da versão "foco"). */
type Progresso = "nada" | "canto" | "linha" | "sobretitulo" | "pontos";
type Forma = "lado" | "quadro" | "foco" | "nenhum" | "invertido";
const VERSAO: Record<LetraAprovar, { forma: Forma; progresso: Progresso }> = {
  a: { forma: "foco", progresso: "nada" },
  b: { forma: "foco", progresso: "canto" },
  c: { forma: "foco", progresso: "linha" },
  d: { forma: "nenhum", progresso: "nada" },
  e: { forma: "foco", progresso: "pontos" },
};

export const NOMES_APROVAR: Record<LetraAprovar, string> = {
  a: "Foco, sem indicador de progresso",
  b: 'Foco, "2 de 3" no canto do cartão',
  c: 'Foco, linha fina no topo do cartão + "2 de 3"',
  d: "Sem stepper (referência)",
  e: 'Foco, pontos + "2 de 3" acima da pergunta',
};

export function lerAprovar(): LetraAprovar {
  const v = new URLSearchParams(window.location.search).get("aprovar");
  return v === "b" || v === "c" || v === "d" || v === "e" ? v : "a";
}

export type Partes = { topo: ReactNode; fim: ReactNode; rodape: ReactNode | null };

export function partesAprovar(
  letra: LetraAprovar,
  itens: ItemParaEnviar[],
  rodapePadrao: ReactNode,
): Partes {
  return { topo: null, fim: <Etapas itens={itens} {...VERSAO[letra]} />, rodape: rodapePadrao };
}

/* ---------- textos ---------- */

const ORDEM = ["prazo", "justificativa", "chaves", "texto", "guia", "provas"];

const PERGUNTA: Record<string, string> = {
  prazo: "Ainda dá tempo de recorrer?",
  justificativa: "O texto cabe no limite?",
  chaves: "Guia e item batem com o demonstrativo?",
  texto: "Todo número do texto tem fonte?",
  guia: "A guia da clínica está certa?",
  provas: "Você tem as provas em mãos?",
};

const CURTO: Record<string, string> = {
  prazo: "Prazo",
  justificativa: "Tamanho",
  chaves: "Guia",
  texto: "Fontes",
  guia: "Guia",
  provas: "Provas",
};

/** Depois de feita, a etapa vira uma afirmação do que ficou garantido. */
function feito(i: ItemParaEnviar): { titulo: string; detalhe?: string | undefined } {
  switch (i.id) {
    case "chaves":
      return {
        titulo: "Guia e item conferidos",
        detalhe: "Batem com o demonstrativo da operadora",
      };
    case "texto":
      return {
        titulo: "Todo número do texto tem fonte",
        detalhe: "Cada valor cita um fato da guia ou do contrato",
      };
    case "provas":
      return { titulo: "Provas em mãos", detalhe: i.detalhe };
    case "guia":
      return { titulo: "Erro na guia da clínica", detalhe: i.detalhe };
    default:
      return { titulo: i.titulo, detalhe: i.estado === "ok" ? undefined : i.detalhe };
  }
}

const pronto = (i: ItemParaEnviar) => i.estado === "ok" || i.estado === "alerta";

/* ---------- peças ---------- */

/** Indicador: concluído em tom neutro escuro (como o botão primário); âmbar se vale olhar. */
const indicador =
  "size-5 border text-[11px] tabular-nums data-[state=inactive]:border-border data-[state=inactive]:bg-background data-[state=inactive]:text-muted-foreground data-[state=active]:border-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=completed]:border-emerald-600 data-[state=completed]:bg-emerald-600 data-[state=completed]:text-white";

function Indicador({ i, n }: { i: ItemParaEnviar; n: number }) {
  return (
    <StepperIndicator
      className={cn(
        indicador,
        i.estado === "alerta" &&
          "data-[state=completed]:border-warning data-[state=completed]:bg-warning/20 data-[state=completed]:text-warning-foreground",
      )}
    >
      {i.estado === "ok" ? (
        <Check className="aprova-check size-3" strokeWidth={3} aria-hidden="true" />
      ) : i.estado === "alerta" ? (
        "!"
      ) : (
        n
      )}
    </StepperIndicator>
  );
}

const separador = "bg-border data-[state=completed]:bg-emerald-600/50 aprova-separador";

function Desfazer({ i }: { i: ItemParaEnviar }) {
  if (!i.aoDesfazer) return null;
  return (
    <button
      type="button"
      onClick={i.aoDesfazer}
      className="aprova-desfazer shrink-0 rounded px-1 text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      Desfazer
    </button>
  );
}

/**
 * Confirmação item a item: cada prova é uma linha marcável (alvo grande). Quando todas estão
 * marcadas, a etapa se confirma sozinha. A faturista vê exatamente o que afirmou ter.
 */
function Confirmar({ i, grande }: { i: ItemParaEnviar; grande?: boolean | undefined }) {
  const partes = (i.detalhe ?? "").split(" · ").filter(Boolean);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  if (!i.controle) return null;
  const alternar = (p: string) => {
    const novas = marcadas.includes(p) ? marcadas.filter((x) => x !== p) : [...marcadas, p];
    setMarcadas(novas);
    if (novas.length === partes.length) {
      // Deixa o último check aparecer antes de a etapa virar resumo.
      setTimeout(
        () => (document.getElementById(i.controleId ?? "") as HTMLElement | null)?.click(),
        260,
      );
    }
  };
  return (
    <ul className={cn("space-y-1.5", grande && "space-y-2")}>
      {partes.map((p) => {
        const on = marcadas.includes(p);
        return (
          <li key={p}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => alternar(p)}
              className={cn(
                "aprova-press aprova-opcao flex w-full items-center gap-2.5 rounded-md border bg-background px-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                grande ? "py-2" : "py-1.5",
                on ? "border-emerald-600/40 bg-emerald-50" : "hover:bg-muted/60",
              )}
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                  on
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-input bg-background",
                )}
              >
                {on ? (
                  <Check className="aprova-check size-3" strokeWidth={3} aria-hidden="true" />
                ) : null}
              </span>
              <span>{p}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ControleOculto({ itens }: { itens: ItemParaEnviar[] }) {
  return (
    <div className="hidden">
      {itens.map((i) => (i.controle ? <span key={i.id}>{i.controle}</span> : null))}
    </div>
  );
}

function Resumo({ i, comIcone }: { i: ItemParaEnviar; comIcone?: boolean }) {
  const f = feito(i);
  return (
    <div className="aprova-resumo group flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2">
        {comIcone ? (
          i.estado === "ok" ? (
            <Check
              className="aprova-check mt-0.5 size-3.5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
          ) : (
            <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" />
          )
        ) : null}
        <div className="min-w-0">
          <p className={cn(i.estado === "alerta" && "font-medium text-warning-foreground")}>
            <span className="sr-only">{i.estado === "ok" ? "Feito: " : "Atenção: "}</span>
            {f.titulo}
          </p>
          {f.detalhe ? <p className="text-xs text-muted-foreground">{f.detalhe}</p> : null}
        </div>
      </div>
      <Desfazer i={i} />
    </div>
  );
}

/** A decisão atual. "grande" é a do foco (versão C). */
function Decisao({
  i,
  grande,
  sobre,
  canto,
}: {
  i: ItemParaEnviar;
  grande?: boolean | undefined;
  /** Acima da pergunta (ex.: pontos de progresso). */
  sobre?: ReactNode;
  /** À direita da pergunta (ex.: "2 de 3"). */
  canto?: ReactNode;
}) {
  return (
    <div key={i.id} className="aprova-cartao space-y-2">
      {sobre}
      <div className="flex items-baseline justify-between gap-4">
        <p className={cn("font-semibold", grande && "text-base")}>{PERGUNTA[i.id] ?? i.titulo}</p>
        {canto}
      </div>
      {i.id === "provas" ? (
        <p className="text-xs text-muted-foreground">Marque cada uma que você já separou.</p>
      ) : i.detalhe ? (
        <p className="text-muted-foreground">{i.detalhe}</p>
      ) : null}
      <div className="pt-1">
        <Confirmar i={i} grande={grande} />
      </div>
    </div>
  );
}

/** Fechamento: diferente das etapas, verde cheio, check que se desenha. Um momento só. */
function Final() {
  return (
    <div
      key="fim"
      className="aprova-final flex items-center gap-3 rounded-lg border border-emerald-600/25 bg-emerald-50 px-3.5 py-3"
    >
      <span className="aprova-selo relative flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
          <path
            className="aprova-traco"
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-emerald-900">Tudo certo, pode enviar</p>
        <p className="text-xs text-emerald-800/80">Conferido e com fonte em cada fato.</p>
      </div>
    </div>
  );
}

/* ---------- etapas ---------- */

function Etapas({
  itens,
  forma,
  progresso,
}: { itens: ItemParaEnviar[]; forma: Forma; progresso: Progresso }) {
  const ord = [...itens].sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
  const idxAtual = ord.findIndex((i) => !pronto(i));
  const atual = idxAtual >= 0 ? ord[idxAtual] : undefined;
  const feitos = ord.filter(pronto);
  const passoAtivo = idxAtual >= 0 ? idxAtual + 1 : ord.length + 1;

  const cab = (
    <div className="flex items-baseline justify-between">
      <h2 id="aprovar-etapas" className="text-corpo font-medium text-muted-foreground">
        Antes de aprovar
      </h2>
      {forma === "foco" ? null : (
        <span className="text-xs tabular-nums text-muted-foreground">
          {feitos.length} de {ord.length}
        </span>
      )}
    </div>
  );

  // A e B — stepper vertical do ReUI. Cada item: indicador + conteúdo; separador ligando.
  const vertical = (destaque: "lado" | "quadro") => (
    <Stepper value={passoAtivo} orientation="vertical">
      <StepperNav className="w-full">
        {ord.map((i, k) => {
          const n = k + 1;
          const ehAtual = i === atual;
          return (
            <StepperItem
              key={i.id}
              step={n}
              completed={pronto(i)}
              className="relative items-start not-last:flex-1"
            >
              <div className="flex w-full items-start gap-3 pb-4 group-last/step:pb-0">
                <span className={cn(ehAtual && destaque === "lado" ? "pt-3" : "pt-0.5")}>
                  <Indicador i={i} n={n} />
                </span>
                <div className="min-w-0 flex-1">
                  {pronto(i) ? (
                    <Resumo i={i} />
                  ) : ehAtual ? (
                    <div
                      className={cn(
                        "rounded-lg border px-3 py-3",
                        destaque === "lado"
                          ? "border-foreground/15 bg-muted/50"
                          : "-mx-1 bg-background shadow-md ring-1 ring-foreground/5",
                      )}
                    >
                      <Decisao i={i} />
                    </div>
                  ) : (
                    <p className="pt-0.5 text-muted-foreground">{PERGUNTA[i.id] ?? i.titulo}</p>
                  )}
                </div>
              </div>
              {k < ord.length - 1 ? (
                <StepperSeparator
                  className={cn(
                    separador,
                    "absolute top-[calc(1.25rem+0.25rem)] left-2.5 m-0 -translate-x-1/2 group-data-[orientation=vertical]/stepper-nav:h-[calc(100%-1.25rem-0.5rem)] group-data-[orientation=vertical]/stepper-nav:w-px",
                    ehAtual && destaque === "lado" && "top-[calc(2rem+0.25rem)]",
                  )}
                />
              ) : null}
            </StepperItem>
          );
        })}
      </StepperNav>
    </Stepper>
  );

  const barra = (pad: string) => (
    <ol
      className={cn("grid gap-2 px-4", pad)}
      style={{ gridTemplateColumns: `repeat(${ord.length}, 1fr)` }}
    >
      {ord.map((i) => (
        <li key={i.id} className="space-y-1.5">
          <span
            aria-hidden="true"
            className="relative block h-1 overflow-hidden rounded-full bg-muted"
          >
            <span
              className={cn(
                "aprova-trilho absolute inset-0 origin-left rounded-full",
                i.estado === "alerta"
                  ? "bg-warning"
                  : i === atual
                    ? "bg-foreground/25"
                    : "bg-emerald-600",
              )}
              style={{ transform: `scaleX(${pronto(i) || i === atual ? 1 : 0})` }}
            />
          </span>
          <span
            className={cn(
              "block text-xs",
              i === atual ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {pronto(i) ? <span className="sr-only">Feito: </span> : null}
            {CURTO[i.id]}
          </span>
        </li>
      ))}
    </ol>
  );

  const n = Math.min(feitos.length + 1, ord.length);
  const contagem = (
    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
      <span className="font-medium text-foreground">{n}</span> de {ord.length}
    </span>
  );
  const pontos = (
    <p className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
      <span aria-hidden="true" className="flex gap-1">
        {ord.map((i) => (
          <span
            key={i.id}
            className={cn(
              "aprova-ponto h-1.5 rounded-full",
              pronto(i)
                ? "w-1.5 bg-emerald-600"
                : i === atual
                  ? "w-4 bg-foreground/70"
                  : "w-1.5 bg-muted-foreground/25",
            )}
          />
        ))}
      </span>
      Etapa {n} de {ord.length}
    </p>
  );

  const corpo =
    forma === "lado" ? (
      <>
        {vertical("lado")}
        {atual ? null : (
          <div className="mt-3">
            <Final />
          </div>
        )}
      </>
    ) : forma === "quadro" ? (
      <div className="rounded-lg border bg-muted/30 px-3 py-3">
        {vertical("quadro")}
        {atual ? null : (
          <div className="mt-3">
            <Final />
          </div>
        )}
      </div>
    ) : forma === "foco" ? (
      <div className="relative overflow-hidden rounded-lg border bg-background">
        {progresso === "linha" ? (
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-muted">
            <span
              className="aprova-trilho absolute inset-0 origin-left bg-emerald-600"
              style={{ transform: `scaleX(${feitos.length / ord.length})` }}
            />
          </span>
        ) : null}
        <div className="px-4 py-4">
          {atual ? (
            <Decisao
              i={atual}
              grande
              sobre={progresso === "pontos" ? pontos : null}
              canto={progresso === "canto" || progresso === "linha" ? contagem : null}
            />
          ) : (
            <Final />
          )}
        </div>
        {feitos.length > 0 ? (
          <div className="space-y-2 border-t bg-muted/20 px-4 py-2.5">
            {feitos.map((i) => (
              <Resumo key={i.id} i={i} comIcone />
            ))}
          </div>
        ) : null}
      </div>
    ) : forma === "invertido" ? (
      <div className="overflow-hidden rounded-lg border bg-background">
        {feitos.length > 0 ? (
          <div className="space-y-2 border-b bg-muted/20 px-4 py-2.5">
            {feitos.map((i) => (
              <Resumo key={i.id} i={i} comIcone />
            ))}
          </div>
        ) : null}
        <div className="px-4 pt-4 pb-3">{atual ? <Decisao i={atual} grande /> : <Final />}</div>
        {barra("pb-3.5")}
      </div>
    ) : (
      <div className="overflow-hidden rounded-lg border bg-background">
        <div className="divide-y px-3">
          {feitos.map((i) => (
            <div key={i.id} className="py-2">
              <Resumo i={i} comIcone />
            </div>
          ))}
          <div className={cn("py-2.5", atual && "-mx-3 bg-muted/40 px-3")}>
            {atual ? <Decisao i={atual} /> : <Final />}
          </div>
        </div>
      </div>
    );

  return (
    <section aria-labelledby="aprovar-etapas" className="space-y-2.5 text-corpo">
      {cab}
      <ControleOculto itens={ord} />
      {corpo}
    </section>
  );
}
