import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { App } from "../../App";
import type { ItemFila } from "../../api";
import { formatarReais, rotuloOperadora } from "../../modelo-fila";
import type { FatoCitavel } from "../versoes/justificativa";
import { nomeDoCampo } from "../versoes/perguntas";

/**
 * PROTÓTIPO DESCARTÁVEL (rota /lab). O app de hoje com um painel de documentos na revisão.
 * Cada documento (guia, demonstrativo, contrato) como o impresso, limpo, com o trecho citado
 * realçado; o seletor no topo troca de documento e ↑↓ anda entre as citações.
 * Destaque nos dois sentidos (mouse aqui realça a pergunta, e vice-versa).
 */
type Doc = "guia" | "demonstrativo" | "contrato";

const DOCS: Record<Doc, string> = {
  guia: "Guia",
  demonstrativo: "Demonstrativo",
  contrato: "Contrato",
};
const ORDEM: Doc[] = ["guia", "demonstrativo", "contrato"];

const curto = (s: string) => s.split("-").at(-1) ?? s;
const reais = (v: string | number | undefined) => formatarReais(Number(v ?? 0));

/** Um campo lido de um documento. `falta` = o campo deveria estar lá e não está. */
type Campo = { rotulo: string; valor: string; falta?: boolean; forte?: boolean; num?: boolean };

/** Uma citação: o fato do recurso, onde ele está e o que ele diz. */
type Citacao = {
  id: string;
  doc: Doc;
  local: string;
  resumo: string;
  campos: Campo[];
  texto?: string;
  nota?: string;
  problema?: boolean;
};

function citacoesDe(fatos: FatoCitavel[], item: ItemFila): Citacao[] {
  let n = 0;
  const lista = fatos.flatMap((f): Citacao[] => {
    const d = f.dados ?? {};
    if (f.id.startsWith("fato:guia:")) {
      return [
        {
          id: f.id,
          doc: "guia",
          local: "Identificação",
          resumo: `Guia ${curto(item.guiaNumero)} do lote ${String(d.loteId)}`,
          campos: [
            { rotulo: "Nº da guia", valor: curto(item.guiaNumero) },
            { rotulo: "Lote", valor: String(d.loteId) },
            { rotulo: "Competência", valor: String(d.competencia) },
          ],
        },
      ];
    }
    if (f.id.startsWith("fato:item:")) {
      return [
        {
          id: f.id,
          doc: "guia",
          local: "Procedimentos",
          resumo: `Procedimento ${String(d.codigoProcedimento)} apresentado por ${reais(d.valorFaturado)}`,
          campos: [
            { rotulo: "Código TUSS", valor: String(d.codigoProcedimento) },
            { rotulo: "Valor apresentado", valor: reais(d.valorFaturado), num: true },
          ],
        },
      ];
    }
    if (f.id.startsWith("fato:glosa:")) {
      return [
        {
          id: f.id,
          doc: "demonstrativo",
          local: "Linha do item",
          resumo: `Glosa ${String(d.codigoGlosa)} de ${reais(d.valorGlosado)} sobre ${reais(d.valorFaturado)}`,
          campos: [
            { rotulo: "Apresentado", valor: reais(d.valorFaturado), num: true },
            { rotulo: "Pago", valor: reais(d.valorPagoDemonstrativo), num: true },
            { rotulo: "Glosado", valor: reais(d.valorGlosado), forte: true, num: true },
            { rotulo: "Código da glosa", valor: String(d.codigoGlosa) },
            ...(d.motivoGlosa ? [{ rotulo: "Motivo", valor: String(d.motivoGlosa) }] : []),
          ],
        },
      ];
    }
    if (f.id.startsWith("regra:campo_obrigatorio:")) {
      const nome = nomeDoCampo(String(d.campo ?? "campo"));
      return [
        {
          id: f.id,
          doc: "guia",
          local: nome,
          resumo: `${nome} não preenchido na guia`,
          campos: [{ rotulo: nome, valor: "Não preenchido", falta: true }],
          problema: true,
        },
      ];
    }
    if (f.id.startsWith("regra:prazo_envio:")) {
      return [
        {
          id: f.id,
          doc: "guia",
          local: "Envio do lote",
          resumo: "Lote enviado fora do prazo",
          campos: [{ rotulo: "Envio", valor: f.descricao, falta: true }],
          texto: f.descricao,
          problema: true,
        },
      ];
    }
    if (f.tipo === "clausula") {
      n += 1;
      return [
        {
          id: f.id,
          doc: "contrato",
          local: `Cláusula ${n}`,
          resumo: f.descricao,
          campos: [],
          texto: f.descricao,
          ...(d.fonteDocumento
            ? {
                nota: `Espelha ${String(d.fonteDocumento)}${d.fontePagina ? `, p. ${String(d.fontePagina)}` : ""}`,
              }
            : {}),
        },
      ];
    }
    return [];
  });
  return ORDEM.flatMap((doc) => lista.filter((c) => c.doc === doc));
}

type Ctx = {
  citacoes: Citacao[];
  ativo: string | undefined;
  realce: string | null;
  onRealce: (id: string | null) => void;
  onAtivar: (id: string) => void;
  item: ItemFila;
};

/** Trecho citável: realça no mouse (e a pergunta do outro lado também), ativa no clique. */
function Alvo({
  id,
  ctx,
  as: Tag = "div",
  className,
  children,
}: {
  id: string;
  ctx: Ctx;
  as?: "div" | "tr";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      id={`doc-${id}`}
      data-ativo={ctx.ativo === id || undefined}
      data-realce={ctx.realce === id || undefined}
      onMouseEnter={() => ctx.onRealce(id)}
      onMouseLeave={() => ctx.onRealce(null)}
      onClick={() => {
        // Clicou no próprio trecho: a marca aparece ali mesmo, sem varrer.
        document.documentElement.dataset.citNav = "direto";
        ctx.onAtivar(id);
      }}
      className={cn("citavel cursor-pointer scroll-mt-24", className)}
    >
      {children}
    </Tag>
  );
}

const rotuloPequeno = "text-xs text-muted-foreground";

function dadosGuia(ctx: Ctx) {
  const cs = ctx.citacoes.filter((c) => c.doc === "guia");
  return {
    cab: cs.find((c) => c.id.startsWith("fato:guia:")),
    proc: cs.find((c) => c.id.startsWith("fato:item:")),
    faltas: cs.filter((c) => c.id.startsWith("regra:campo_obrigatorio:")),
    atraso: cs.find((c) => c.id.startsWith("regra:prazo_envio:")),
  };
}
function dadosDemo(ctx: Ctx) {
  const g = ctx.citacoes.find((c) => c.doc === "demonstrativo");
  const v = (r: string) => g?.campos.find((c) => c.rotulo === r)?.valor;
  const proc = ctx.citacoes.find((c) => c.id.startsWith("fato:item:"))?.campos[0]?.valor;
  return { g, v, proc };
}

// ——— Documento ———
// Uma folha só; cabeçalho do impresso (nome do documento + nº à direita) e uma grade de células
// com filetes de 1px, rótulo pequeno no canto de cima de cada célula, como o papel.

function Folha({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-lg border bg-background">{children}</div>;
}

function CabImpresso({ titulo, sub, num }: { titulo: string; sub: string; num?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 border-b px-3 pt-3 pb-2.5">
      <div className="min-w-0">
        <h3 className="text-destaque font-semibold">{titulo}</h3>
        <p className={rotuloPequeno}>{sub}</p>
      </div>
      {num ? (
        <div className="shrink-0 text-right">
          <p className={rotuloPequeno}>Nº</p>
          <p className="text-corpo font-medium tabular-nums">{num}</p>
        </div>
      ) : null}
    </div>
  );
}

function Celula({
  r,
  v,
  className,
  direita,
}: {
  r: string;
  v: ReactNode;
  className?: string;
  direita?: boolean;
}) {
  return (
    <div className={cn("min-w-0 px-3 py-2", direita && "text-right", className)}>
      <p className={rotuloPequeno}>{r}</p>
      <div className="break-words text-corpo font-medium tabular-nums">{v ?? "—"}</div>
    </div>
  );
}

function Secao({ titulo }: { titulo: string }) {
  return <p className="border-b px-3 pt-2.5 pb-1 text-xs font-medium">{titulo}</p>;
}

function DocGuia({ ctx }: { ctx: Ctx }) {
  const { cab, proc, faltas, atraso } = dadosGuia(ctx);
  return (
    <Folha>
      <CabImpresso
        titulo="Guia de SP/SADT"
        sub={`${rotuloOperadora(ctx.item.operadoraId)} · TISS 4.03.00`}
        num={cab?.campos[0]?.valor ?? curto(ctx.item.guiaNumero)}
      />
      {atraso ? (
        <Alvo id={atraso.id} ctx={ctx} className="border-b px-3 py-2">
          <p className="flex items-center gap-1.5 text-corpo font-medium text-warning-foreground">
            <AlertTriangle className="size-3.5" /> Lote enviado fora do prazo
          </p>
          <p className={rotuloPequeno}>{atraso.texto}</p>
        </Alvo>
      ) : null}
      <Secao titulo="Dados da guia" />
      {cab ? (
        <Alvo id={cab.id} ctx={ctx} className="grid grid-cols-3 divide-x border-b">
          <Celula r="Lote" v={cab.campos[1]?.valor} />
          <Celula r="Competência" v={cab.campos[2]?.valor} />
          <Celula r="Envio" v={atraso ? "Fora do prazo" : "No prazo"} />
        </Alvo>
      ) : null}
      <Secao titulo="Beneficiário" />
      <div className="grid grid-cols-2 divide-x border-b">
        {faltas.length > 0 ? (
          faltas.map((c) => (
            <Alvo key={c.id} id={c.id} ctx={ctx} className="p-1">
              <div className="rounded-md border border-dashed border-warning px-2 py-1">
                <p className={rotuloPequeno}>{c.local}</p>
                <p className="text-corpo font-medium text-warning-foreground">Não preenchido</p>
              </div>
            </Alvo>
          ))
        ) : (
          <p className="col-span-2 px-3 py-2 text-corpo text-muted-foreground">
            Campos exigidos preenchidos.
          </p>
        )}
      </div>
      <Secao titulo="Procedimento realizado" />
      {proc ? (
        <Alvo id={proc.id} ctx={ctx} className="grid grid-cols-[1fr_auto] divide-x">
          <Celula r="Código TUSS" v={proc.campos[0]?.valor} />
          <Celula r="Valor apresentado" v={proc.campos[1]?.valor} direita />
        </Alvo>
      ) : (
        <p className="px-3 py-2 text-corpo text-muted-foreground">Nenhum procedimento citado.</p>
      )}
    </Folha>
  );
}

function DocDemonstrativo({ ctx }: { ctx: Ctx }) {
  const { g, v, proc } = dadosDemo(ctx);
  return (
    <Folha>
      <CabImpresso
        titulo="Demonstrativo de análise de conta"
        sub={`${rotuloOperadora(ctx.item.operadoraId)} · guia ${curto(ctx.item.guiaNumero)}`}
      />
      <Secao titulo="Item glosado" />
      {g ? (
        <Alvo id={g.id} ctx={ctx} className="block">
          <table className="w-full text-corpo tabular-nums">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="px-3 pt-2 text-left font-normal">Procedimento</th>
                <th className="px-3 pt-2 text-right font-normal">Apresentado</th>
                <th className="px-3 pt-2 text-right font-normal">Pago</th>
                <th className="px-3 pt-2 text-right font-normal">Glosado</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b align-baseline font-medium">
                <td className="px-3 pb-2">{proc ?? "—"}</td>
                <td className="px-3 pb-2 text-right">{v("Apresentado")}</td>
                <td className="px-3 pb-2 text-right">{v("Pago")}</td>
                <td className="px-3 pb-2 text-right text-destaque font-semibold">{v("Glosado")}</td>
              </tr>
            </tbody>
          </table>
          <div className="flex items-baseline gap-2 px-3 py-2 text-corpo">
            <span className={rotuloPequeno}>Glosa</span>
            <span className="rounded-md border px-1.5 py-px font-medium tabular-nums">
              {v("Código da glosa")}
            </span>
            <span className={v("Motivo") ? undefined : "text-muted-foreground"}>
              {v("Motivo") ?? "Sem descrição para este código"}
            </span>
          </div>
        </Alvo>
      ) : (
        <p className="px-3 py-2 text-corpo text-muted-foreground">
          O recurso não cita nenhuma linha deste demonstrativo.
        </p>
      )}
    </Folha>
  );
}

function DocContrato({ ctx }: { ctx: Ctx }) {
  const cs = ctx.citacoes.filter((c) => c.doc === "contrato");
  return (
    <Folha>
      <CabImpresso
        titulo="Contrato de prestação de serviços"
        sub={`Clínica × ${rotuloOperadora(ctx.item.operadoraId)}`}
      />
      {cs.length === 0 ? (
        <p className="px-3 py-2 text-corpo text-muted-foreground">
          Nenhuma cláusula deste contrato vale para esta glosa.
        </p>
      ) : (
        <div className="divide-y">
          {cs.map((c) => (
            <Alvo key={c.id} id={c.id} ctx={ctx} className="space-y-1 px-3 py-2.5">
              <p className="text-xs font-medium">{c.local}</p>
              <p className="text-pretty text-corpo leading-relaxed">{c.texto}</p>
              {c.nota ? <p className={rotuloPequeno}>{c.nota}</p> : null}
            </Alvo>
          ))}
        </div>
      )}
    </Folha>
  );
}

function VarianteDocumento({ ctx, aba }: { ctx: Ctx; aba: Doc }) {
  return (
    <div className="p-4">
      {aba === "guia" ? <DocGuia ctx={ctx} /> : null}
      {aba === "demonstrativo" ? <DocDemonstrativo ctx={ctx} /> : null}
      {aba === "contrato" ? <DocContrato ctx={ctx} /> : null}
    </div>
  );
}

// ——— Painel ———

const digitando = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

function PainelDocumento({
  fatos,
  ativa,
  item,
  realce,
  onRealce,
  onAtivar,
}: {
  fatos: FatoCitavel[];
  ativa: string[];
  item: ItemFila;
  realce: string | null;
  onRealce: (id: string | null) => void;
  onAtivar: (id: string) => void;
}) {
  const citacoes = citacoesDe(fatos, item);
  const ativo = ativa.find((id) => citacoes.some((c) => c.id === id));
  const atual = citacoes.find((c) => c.id === ativo);
  const indice = atual ? citacoes.indexOf(atual) : -1;
  const [aba, setAba] = useState<Doc>("guia");

  const ir = (passo: 1 | -1) => {
    if (citacoes.length === 0) return;
    const de = indice < 0 && passo === -1 ? 0 : indice;
    const prox = citacoes[(de + passo + citacoes.length) % citacoes.length];
    if (prox) onAtivar(prox.id);
  };

  // ↑↓ andam pelas citações quando ninguém está digitando.
  // biome-ignore lint/correctness/useExhaustiveDependencies: ir muda a cada render
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (digitando(e.target) || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        document.documentElement.dataset.citNav = "teclado";
        ir(e.key === "ArrowDown" ? 1 : -1);
      }
    };
    const ponteiro = () => delete document.documentElement.dataset.citNav;
    window.addEventListener("keydown", tecla);
    window.addEventListener("pointerdown", ponteiro);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("pointerdown", ponteiro);
    };
  }, [indice, citacoes.length]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando muda a citação
  useEffect(() => {
    if (!atual) return;
    setAba(atual.doc);
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      document
        .getElementById(`doc-${atual.id}`)
        ?.scrollIntoView({ block: "nearest", behavior: semMovimento ? "auto" : "smooth" }),
    );
  }, [atual?.id]);

  // Mouse numa pergunta mostra, por enquanto, o documento de onde ela vem.
  const doRealce = citacoes.find((c) => c.id === realce)?.doc;
  const abaVista = doRealce ?? aba;

  const ctx: Ctx = { citacoes, ativo, realce, onRealce, onAtivar, item };

  return (
    <div className="flex h-full flex-col bg-muted/30">
      <div className="flex items-center gap-2 border-b bg-background px-3 py-2">
        <div className="flex rounded-md bg-muted p-0.5" role="tablist" aria-label="Documento">
          {ORDEM.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={abaVista === d}
              onClick={() => setAba(d)}
              className={cn(
                "flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                abaVista === d
                  ? "bg-background font-medium shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {DOCS[d]}
              {atual && atual.doc === d && abaVista !== d ? (
                <span aria-hidden="true" className="size-1 rounded-full bg-foreground/50" />
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <VarianteDocumento ctx={ctx} aba={abaVista} />
      </ScrollArea>
    </div>
  );
}

export function LabDocumento() {
  return <App basepath="/lab" lateral={(a) => <PainelDocumento {...a} />} />;
}
