import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { useState } from "react";
import type { RegistroPagamento } from "../../api";
import { contaDoEnvio } from "../../modelo-pagamentos";
import type { Fase } from "./useRevisao";

/** Peças da revisão do recurso: o quadro "Antes de aprovar" e as respostas da operadora. */
export type ItemParaEnviar = {
  id: string;
  /** ok: feito; alerta: vale olhar, não bloqueia; erro: bloqueia; pendente: falta a faturista. */
  estado: "ok" | "alerta" | "erro" | "pendente";
  titulo: string;
  /** O que fazer, ou (nas provas) o que separar, separado por " · ". */
  detalhe?: string;
  /** Etapa que a faturista confirma: cada parte do detalhe vira uma linha marcável. */
  aoConfirmar?: () => void;
  /** Quando feito, deixa a faturista desfazer. */
  aoDesfazer?: () => void;
};

/** Ordem fixa das etapas: a mesma em toda glosa, para o olho reconhecer. */
const ORDEM = ["prazo", "justificativa", "chaves", "texto", "guia", "provas"];

/** O que se pergunta enquanto a etapa está aberta. */
const PERGUNTA: Record<string, string> = {
  prazo: "Ainda dá tempo de recorrer?",
  justificativa: "O texto cabe no limite?",
  chaves: "Guia e item batem com o demonstrativo?",
  texto: "Todo número do texto tem fonte?",
  guia: "A guia da clínica está certa?",
  provas: "Você tem as provas em mãos?",
};

/** Depois de feita, a etapa vira uma afirmação do que ficou garantido. */
function feito(i: ItemParaEnviar): { titulo: string; detalhe?: string | undefined } {
  switch (i.id) {
    case "chaves":
      return { titulo: "Guia e item conferidos", detalhe: "Batem com o demonstrativo da operadora" };
    case "texto":
      return {
        titulo: "Todo número do texto tem fonte",
        detalhe: "Cada valor cita um fato da guia ou do contrato",
      };
    case "provas":
      return { titulo: "Provas em mãos", detalhe: i.detalhe };
    default:
      return { titulo: i.titulo, detalhe: i.estado === "ok" ? undefined : i.detalhe };
  }
}

/** Alerta não bloqueia: conta como etapa vencida, mas continua em âmbar no resumo. */
const vencida = (i: ItemParaEnviar) => i.estado === "ok" || i.estado === "alerta";

/**
 * Confirmação item a item: cada prova é uma linha marcável. Quando todas estão marcadas, a
 * etapa se confirma sozinha. A faturista vê exatamente o que afirmou ter.
 */
function Confirmar({ i }: { i: ItemParaEnviar }) {
  const partes = (i.detalhe ?? "").split(" · ").filter(Boolean);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const aoConfirmar = i.aoConfirmar;
  if (!aoConfirmar) return null;
  const alternar = (p: string) => {
    const novas = marcadas.includes(p) ? marcadas.filter((x) => x !== p) : [...marcadas, p];
    setMarcadas(novas);
    // Deixa o último check aparecer antes de a etapa virar resumo.
    if (novas.length === partes.length) setTimeout(aoConfirmar, 260);
  };
  return (
    <ul className="space-y-2">
      {partes.map((p) => {
        const on = marcadas.includes(p);
        return (
          <li key={p}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => alternar(p)}
              className={cn(
                "aprova-opcao flex w-full items-center gap-2.5 rounded-md border bg-background px-2.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-emerald-600/40 bg-emerald-50" : "hover:bg-muted/60",
              )}
            >
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                  on ? "border-emerald-600 bg-emerald-600 text-white" : "border-input bg-background",
                )}
              >
                {on ? (
                  <Check className="aprova-check size-3" strokeWidth={3} aria-hidden="true" />
                ) : null}
              </span>
              {p}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Resumo({ i }: { i: ItemParaEnviar }) {
  const f = feito(i);
  return (
    <div className="aprova-resumo group flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2">
        {i.estado === "ok" ? (
          <Check
            className="aprova-check mt-0.5 size-3.5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
        ) : (
          <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" />
        )}
        <div className="min-w-0">
          <p className={cn(i.estado === "alerta" && "font-medium text-warning-foreground")}>
            <span className="sr-only">{i.estado === "ok" ? "Feito: " : "Atenção: "}</span>
            {f.titulo}
          </p>
          {f.detalhe ? <p className="text-xs text-muted-foreground">{f.detalhe}</p> : null}
        </div>
      </div>
      {i.aoDesfazer ? (
        <button
          type="button"
          onClick={i.aoDesfazer}
          className="aprova-desfazer shrink-0 rounded px-1 text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Desfazer
        </button>
      ) : null}
    </div>
  );
}

/** Fechamento: diferente das etapas, verde cheio e um check que se desenha. Um momento só. */
function Pronto() {
  return (
    <div className="aprova-final flex items-center gap-3 rounded-lg border border-emerald-600/25 bg-emerald-50 px-3.5 py-3">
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

/**
 * O que falta antes de aprovar, uma etapa por vez. A etapa atual fica em foco no alto, com a
 * pergunta e "N de M" no canto; as vencidas descem como afirmações do que ficou garantido.
 * Quando nada falta, o foco vira o selo de pronto.
 */
export function AntesDeAprovar({ itens }: { itens: ItemParaEnviar[] }) {
  const ord = [...itens].sort((a, b) => ORDEM.indexOf(a.id) - ORDEM.indexOf(b.id));
  const atual = ord.find((i) => !vencida(i));
  const feitos = ord.filter(vencida);
  const n = Math.min(feitos.length + 1, ord.length);
  return (
    <section aria-labelledby="antes-de-aprovar" className="space-y-2.5 text-corpo">
      <h2 id="antes-de-aprovar" className="text-corpo font-medium text-muted-foreground">
        Antes de aprovar
      </h2>
      <div className="overflow-hidden rounded-lg border bg-background">
        <div className="px-4 py-4">
          {atual ? (
            <div key={atual.id} className="aprova-cartao space-y-2">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-base font-semibold">{PERGUNTA[atual.id] ?? atual.titulo}</p>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  <span className="sr-only">Etapa </span>
                  <span className="font-medium text-foreground">{n}</span> de {ord.length}
                </span>
              </div>
              {atual.aoConfirmar ? (
                <p className="text-xs text-muted-foreground">Marque cada uma que você já separou.</p>
              ) : atual.detalhe ? (
                <p
                  className={cn(
                    atual.estado === "erro" ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {atual.detalhe}
                </p>
              ) : null}
              <div className="pt-1">
                <Confirmar i={atual} />
              </div>
            </div>
          ) : (
            <Pronto />
          )}
        </div>
        {feitos.length > 0 ? (
          <div className="space-y-2 border-t bg-muted/20 px-4 py-2.5">
            {feitos.map((i) => (
              <Resumo key={i.id} i={i} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Resposta da glosa enviada logo antes, no topo da próxima, com a mesma conta de Pagamentos. */
export function AvisoAnterior({ registro }: { registro: RegistroPagamento }) {
  const c = contaDoEnvio(registro);
  return (
    <output className="entra-suave flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-corpo tabular-nums">
      <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
      {c.pago ? (
        <span>
          Enviado. Valor recuperado {c.recuperado}, taxa de êxito {c.taxa} = {c.taxaCobrada}.{" "}
          <span className="font-medium">Fica para a clínica {c.fica}.</span>
        </span>
      ) : (
        <span>Enviado. A operadora negou o recurso, então não há taxa de êxito.</span>
      )}
    </output>
  );
}

/** Resposta da operadora ao último recurso enviado, com a conta da taxa de êxito. */
export function Resposta({ fase }: { fase: Extract<Fase, { tipo: "respondido" }> }) {
  const c = contaDoEnvio(fase.registro);
  return (
    <section aria-live="polite" className="entra-suave rounded-lg border p-4">
      <h3
        className={cn(
          "text-sm font-semibold",
          c.pago ? "text-success-foreground" : "text-destructive",
        )}
      >
        {c.pago ? `A operadora pagou ${c.recuperado}` : "A operadora negou o recurso"}
      </h3>
      {c.pago ? (
        <dl className="mt-3 space-y-1.5 text-corpo tabular-nums">
          <div className="flex justify-between">
            <dt>Valor recuperado</dt>
            <dd>{c.recuperado}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Taxa de êxito cobrada ({c.taxa} do valor pago)</dt>
            <dd>{c.taxaCobrada}</dd>
          </div>
          <div className="flex justify-between border-t pt-1.5 font-semibold">
            <dt>Fica para a clínica</dt>
            <dd>{c.fica}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-1 text-corpo text-muted-foreground">
          Nada foi pago, então não há taxa de êxito.
        </p>
      )}
    </section>
  );
}
