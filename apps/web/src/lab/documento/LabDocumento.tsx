import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Receipt,
  ScrollText,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { App } from "../../App";
import type { ItemFila } from "../../api";
import { formatarReais, rotuloOperadora } from "../../modelo-fila";
import type { FatoCitavel } from "../versoes/justificativa";
import { nomeDoCampo } from "../versoes/perguntas";

/**
 * PROTÓTIPO DESCARTÁVEL (rota /lab). O app de hoje com um painel de documentos na revisão.
 * Duas variações de apresentação, todas a partir das mesmas citações:
 *  Documento: cada documento na sua forma (guia em caixas, demonstrativo em tabela, contrato
 *    em cláusulas), com o trecho destacado. Referência: o leitor de fonte do NotebookLM, que
 *    rola até a citação.
 *  Campos: o que foi lido de cada documento, campo a campo, com lido/falta. Referência: a
 *    verificação de recibo do Ramp (valor, data e estabelecimento conferidos um a um).
 * Abre em Campos; clicar num campo leva ao Documento já rolado até o trecho.
 * Destaque nos dois sentidos (mouse aqui realça a pergunta, e vice-versa) e ↑↓ entre citações.
 * A numeração dos campos da guia é ilustrativa, não a do padrão TISS.
 */
type Doc = "guia" | "demonstrativo" | "contrato";
type Variante = "documento" | "campos";

const DOCS: Record<Doc, { nome: string; icone: ReactNode }> = {
  guia: { nome: "Guia SP/SADT", icone: <FileText /> },
  demonstrativo: { nome: "Demonstrativo", icone: <Receipt /> },
  contrato: { nome: "Contrato", icone: <ScrollText /> },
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
      onClick={() => ctx.onAtivar(id)}
      className={cn("citavel cursor-pointer scroll-mt-24", className)}
    >
      {children}
    </Tag>
  );
}

const rotuloPequeno = "text-[11px] text-muted-foreground";

// ——— Documento ———

function CaixaCampo({
  n,
  rotulo,
  valor,
  falta,
  className,
}: {
  n: number;
  rotulo: string;
  valor?: string | undefined;
  falta?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "-mb-px -mr-px min-h-12 border px-2 py-1.5",
        falta && "border-dashed border-warning",
        className,
      )}
    >
      <p className="text-[11px] text-muted-foreground">
        {n} · {rotulo}
      </p>
      <p
        className={cn(
          "mt-0.5 text-[13px] tabular-nums",
          falta
            ? "font-medium text-warning-foreground"
            : valor
              ? "font-medium"
              : "text-muted-foreground/60",
        )}
      >
        {falta ? "Não preenchido" : (valor ?? "—")}
      </p>
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h4 className="text-[11px] font-medium text-muted-foreground">{titulo}</h4>
      {children}
    </section>
  );
}

function DocGuia({ ctx }: { ctx: Ctx }) {
  const cs = ctx.citacoes.filter((c) => c.doc === "guia");
  const cab = cs.find((c) => c.id.startsWith("fato:guia:"));
  const proc = cs.find((c) => c.id.startsWith("fato:item:"));
  const faltas = cs.filter((c) => c.id.startsWith("regra:campo_obrigatorio:"));
  const atraso = cs.find((c) => c.id.startsWith("regra:prazo_envio:"));
  const carteira = faltas.find((c) => c.id.endsWith(":numeroCarteira"));
  const outras = faltas.filter((c) => c !== carteira);
  const pendencias = faltas.length + (atraso ? 1 : 0);
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Guia de SP/SADT</h3>
          <p className={rotuloPequeno}>
            {pendencias === 0
              ? "Sem pendência de preenchimento citada"
              : `${pendencias} ${pendencias === 1 ? "pendência" : "pendências"} no recurso`}
          </p>
        </div>
        <span className={rotuloPequeno}>TISS 4.03.00</span>
      </div>
      {atraso ? (
        <Alvo
          id={atraso.id}
          ctx={ctx}
          className="flex gap-2 rounded-lg border border-warning/40 p-2.5"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning-foreground" />
          <div>
            <p className="text-[13px] font-medium">Lote enviado fora do prazo</p>
            <p className="text-[13px] text-muted-foreground">{atraso.texto}</p>
          </div>
        </Alvo>
      ) : null}
      <Secao titulo="Dados da guia">
        {cab ? (
          <Alvo id={cab.id} ctx={ctx} className="rounded-md">
            <div className="grid grid-cols-3">
              <CaixaCampo n={1} rotulo="Operadora" valor={rotuloOperadora(ctx.item.operadoraId)} />
              <CaixaCampo n={2} rotulo="Nº da guia" valor={cab.campos[0]?.valor} />
              <CaixaCampo n={3} rotulo="Competência" valor={cab.campos[2]?.valor} />
              <CaixaCampo n={4} rotulo="Lote" valor={cab.campos[1]?.valor} className="col-span-3" />
            </div>
          </Alvo>
        ) : (
          <p className={rotuloPequeno}>Identificação da guia não citada no recurso.</p>
        )}
      </Secao>
      <Secao titulo="Beneficiário">
        <div className="grid grid-cols-3">
          {carteira ? (
            <Alvo id={carteira.id} ctx={ctx} className="col-span-3 rounded-md">
              <CaixaCampo n={8} rotulo="Número da carteira" falta />
            </Alvo>
          ) : (
            <CaixaCampo n={8} rotulo="Número da carteira" className="col-span-3" />
          )}
          {outras.map((c, i) => (
            <Alvo key={c.id} id={c.id} ctx={ctx} className="col-span-3 rounded-md">
              <CaixaCampo n={10 + i} rotulo={c.local} falta />
            </Alvo>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground/80">
          Campo com — está na guia, mas não entra neste recurso.
        </p>
      </Secao>
      <Secao titulo="Procedimentos realizados">
        <table className="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground [&>th]:border-b">
              <th className="py-1.5 pl-1 font-normal">Tabela</th>
              <th className="py-1.5 font-normal">Código TUSS</th>
              <th className="py-1.5 pr-1 text-right font-normal">Valor apresentado</th>
            </tr>
          </thead>
          <tbody>
            {proc ? (
              <Alvo as="tr" id={proc.id} ctx={ctx}>
                <td className="py-2 pl-1 text-muted-foreground">22</td>
                <td className="py-2 font-medium">{proc.campos[0]?.valor}</td>
                <td className="py-2 pr-1 text-right font-medium">{proc.campos[1]?.valor}</td>
              </Alvo>
            ) : (
              <tr>
                <td colSpan={3} className="py-2 pl-1 text-muted-foreground">
                  Nenhum procedimento citado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Secao>
    </div>
  );
}

function LinhaConta({
  sinal,
  rotulo,
  valor,
  forte,
}: {
  sinal: string;
  rotulo: string;
  valor: string;
  forte?: boolean;
}) {
  return (
    <div className={cn("flex items-baseline gap-2 py-1", forte && "mt-1 border-t pt-2")}>
      <span className="w-3 text-muted-foreground">{sinal}</span>
      <span className={cn("flex-1", forte ? "font-medium" : "text-muted-foreground")}>
        {rotulo}
      </span>
      <span className={cn("tabular-nums", forte ? "text-base font-semibold" : "font-medium")}>
        {valor}
      </span>
    </div>
  );
}

function DocDemonstrativo({ ctx }: { ctx: Ctx }) {
  const g = ctx.citacoes.find((c) => c.doc === "demonstrativo");
  const proc = ctx.citacoes.find((c) => c.id.startsWith("fato:item:"))?.campos[0]?.valor;
  const v = (r: string) => g?.campos.find((c) => c.rotulo === r)?.valor ?? "—";
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Demonstrativo de análise de conta</h3>
        <p className={rotuloPequeno}>
          {rotuloOperadora(ctx.item.operadoraId)} · guia {curto(ctx.item.guiaNumero)}
        </p>
      </div>
      {g ? (
        <Alvo id={g.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-2">
          <div className="mb-2 flex items-baseline justify-between gap-3 text-[13px]">
            <p>
              <span className={rotuloPequeno}>Procedimento </span>
              <span className="font-medium tabular-nums">{proc ?? "—"}</span>
            </p>
            <p>
              <span className={rotuloPequeno}>Código da glosa </span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-semibold tabular-nums">
                {v("Código da glosa")}
              </span>
            </p>
          </div>
          {g.campos.some((c) => c.rotulo === "Motivo") ? (
            <p className="mb-2 text-[13px] font-medium">{v("Motivo")}</p>
          ) : (
            <p className={cn(rotuloPequeno, "mb-2")}>Sem descrição cadastrada para este código</p>
          )}
          <div className="text-[13px]">
            <LinhaConta sinal="" rotulo="Apresentado" valor={v("Apresentado")} />
            <LinhaConta sinal="−" rotulo="Pago pela operadora" valor={v("Pago")} />
            <LinhaConta sinal="=" rotulo="Glosado" valor={v("Glosado")} forte />
          </div>
        </Alvo>
      ) : (
        <p className="text-[13px] text-muted-foreground">
          O recurso não cita nenhuma linha deste demonstrativo.
        </p>
      )}
    </div>
  );
}

function DocContrato({ ctx }: { ctx: Ctx }) {
  const cs = ctx.citacoes.filter((c) => c.doc === "contrato");
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Contrato de prestação de serviços</h3>
        <p className={rotuloPequeno}>
          Clínica × {rotuloOperadora(ctx.item.operadoraId)} · {cs.length}{" "}
          {cs.length === 1 ? "cláusula citada" : "cláusulas citadas"}
        </p>
      </div>
      {cs.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">
          Nenhuma cláusula deste contrato vale para esta glosa.
        </p>
      ) : (
        <div className="space-y-2">
          {cs.map((c) => (
            <Alvo key={c.id} id={c.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-2">
              <p className="text-[11px] font-medium text-muted-foreground">{c.local}</p>
              <p className="mt-0.5 text-pretty text-[13px] leading-relaxed">{c.texto}</p>
              {c.nota ? <p className={cn(rotuloPequeno, "mt-1")}>{c.nota}</p> : null}
            </Alvo>
          ))}
        </div>
      )}
    </div>
  );
}

// ——— PROTÓTIPO: variantes da guia (?guia=hoje|A|B|C, barra flutuante, ← →) ———
// Pergunta: como a guia fica clara para a faturista? Jogar fora as perdedoras depois da escolha.

type PartesGuia = {
  cab: Citacao | undefined;
  proc: Citacao | undefined;
  faltas: Citacao[];
  atraso: Citacao | undefined;
};

function partesGuia(ctx: Ctx): PartesGuia {
  const cs = ctx.citacoes.filter((c) => c.doc === "guia");
  return {
    cab: cs.find((c) => c.id.startsWith("fato:guia:")),
    proc: cs.find((c) => c.id.startsWith("fato:item:")),
    faltas: cs.filter((c) => c.id.startsWith("regra:campo_obrigatorio:")),
    atraso: cs.find((c) => c.id.startsWith("regra:prazo_envio:")),
  };
}

/** A — Resumo: a guia em duas frases e o veredito. Sem caixas; só o que o recurso usa. */
function GuiaResumo({ ctx }: { ctx: Ctx }) {
  const { cab, proc, faltas, atraso } = partesGuia(ctx);
  const problemas = [...faltas, ...(atraso ? [atraso] : [])];
  return (
    <div className="space-y-5">
      {cab ? (
        <Alvo id={cab.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-1.5">
          <p className={rotuloPequeno}>Guia de SP/SADT · TISS 4.03.00</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">Guia {cab.campos[0]?.valor}</p>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {rotuloOperadora(ctx.item.operadoraId)} · competência {cab.campos[2]?.valor} · lote{" "}
            {cab.campos[1]?.valor}
          </p>
        </Alvo>
      ) : null}

      <div className="space-y-2">
        <p className="text-[13px] font-medium">
          {problemas.length === 0
            ? "A guia está completa"
            : `${problemas.length} ${problemas.length === 1 ? "problema" : "problemas"} na guia`}
        </p>
        {problemas.length === 0 ? (
          <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <Check className="size-3.5 text-success" />
            Campos exigidos preenchidos e lote enviado no prazo.
          </p>
        ) : (
          <ul className="space-y-1">
            {problemas.map((c) => (
              <li key={c.id}>
                <Alvo id={c.id} ctx={ctx} className="-mx-2 flex gap-2 rounded-lg px-2 py-1.5">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning-foreground" />
                  <span className="text-[13px]">{c.problema && c.texto ? c.texto : c.resumo}</span>
                </Alvo>
              </li>
            ))}
          </ul>
        )}
      </div>

      {proc ? (
        <Alvo id={proc.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-1.5">
          <p className={rotuloPequeno}>Procedimento glosado</p>
          <div className="mt-1 flex items-baseline justify-between gap-3 text-[13px] tabular-nums">
            <span className="font-medium">TUSS {proc.campos[0]?.valor}</span>
            <span className="font-medium">{proc.campos[1]?.valor}</span>
          </div>
        </Alvo>
      ) : null}
    </div>
  );
}

/** B — Formulário em faixas: seções da guia à esquerda, campos à direita, como o papel. */
function GuiaFaixas({ ctx }: { ctx: Ctx }) {
  const { cab, proc, faltas, atraso } = partesGuia(ctx);
  const Faixa = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 border-t py-3 first:border-t-0 first:pt-0">
      <p className="pt-0.5 text-[11px] font-medium text-muted-foreground">{titulo}</p>
      <div className="min-w-0 space-y-2">{children}</div>
    </div>
  );
  const Par = ({ r, v }: { r: string; v: string | undefined }) => (
    <div>
      <p className={rotuloPequeno}>{r}</p>
      <p className="text-[13px] font-medium tabular-nums">{v ?? "—"}</p>
    </div>
  );
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">Guia de SP/SADT</h3>
        <span className={rotuloPequeno}>TISS 4.03.00</span>
      </div>
      <Faixa titulo="Identificação">
        {cab ? (
          <Alvo id={cab.id} ctx={ctx} className="-mx-2 grid grid-cols-2 gap-2 rounded-lg px-2 py-1">
            <Par r="Nº da guia" v={cab.campos[0]?.valor} />
            <Par r="Competência" v={cab.campos[2]?.valor} />
            <Par r="Operadora" v={rotuloOperadora(ctx.item.operadoraId)} />
            <Par r="Lote" v={cab.campos[1]?.valor} />
          </Alvo>
        ) : (
          <p className={rotuloPequeno}>Não citada.</p>
        )}
      </Faixa>
      <Faixa titulo="Beneficiário">
        {faltas.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Campos exigidos preenchidos.</p>
        ) : (
          faltas.map((c) => (
            <Alvo key={c.id} id={c.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-1">
              <p className={rotuloPequeno}>{c.local}</p>
              <p className="text-[13px] font-medium text-warning-foreground">Não preenchido</p>
            </Alvo>
          ))
        )}
      </Faixa>
      <Faixa titulo="Procedimento">
        {proc ? (
          <Alvo
            id={proc.id}
            ctx={ctx}
            className="-mx-2 flex items-baseline justify-between rounded-lg px-2 py-1 tabular-nums"
          >
            <Par r="Código TUSS" v={proc.campos[0]?.valor} />
            <div className="text-right">
              <p className={rotuloPequeno}>Valor apresentado</p>
              <p className="text-[13px] font-medium">{proc.campos[1]?.valor}</p>
            </div>
          </Alvo>
        ) : null}
      </Faixa>
      <Faixa titulo="Envio do lote">
        {atraso ? (
          <Alvo id={atraso.id} ctx={ctx} className="-mx-2 rounded-lg px-2 py-1">
            <p className="text-[13px] font-medium text-warning-foreground">Fora do prazo</p>
            <p className="text-[13px] text-muted-foreground">{atraso.texto}</p>
          </Alvo>
        ) : (
          <p className="text-[13px] text-muted-foreground">No prazo.</p>
        )}
      </Faixa>
    </div>
  );
}

/** C — Conferência: o que a operadora checa na guia, uma pergunta por linha, resposta à direita. */
function GuiaConferencia({ ctx }: { ctx: Ctx }) {
  const { cab, proc, faltas, atraso } = partesGuia(ctx);
  const Linha = ({
    id,
    pergunta,
    resposta,
    ok,
    detalhe,
  }: {
    id: string | undefined;
    pergunta: string;
    resposta: string;
    ok: boolean;
    detalhe?: string | undefined;
  }) => {
    const corpo = (
      <div className="flex items-start gap-2.5 py-2.5">
        {ok ? (
          <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
        ) : (
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning-foreground" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px]">{pergunta}</p>
          {detalhe ? <p className={rotuloPequeno}>{detalhe}</p> : null}
        </div>
        <p
          className={cn(
            "text-right text-[13px] font-medium tabular-nums",
            !ok && "text-warning-foreground",
          )}
        >
          {resposta}
        </p>
      </div>
    );
    return id ? (
      <Alvo id={id} ctx={ctx} className="-mx-2 rounded-lg px-2">
        {corpo}
      </Alvo>
    ) : (
      corpo
    );
  };
  return (
    <div>
      <div className="mb-1">
        <h3 className="text-sm font-semibold">
          Guia {cab?.campos[0]?.valor ?? curto(ctx.item.guiaNumero)}
        </h3>
        <p className={rotuloPequeno}>
          {rotuloOperadora(ctx.item.operadoraId)} · competência {cab?.campos[2]?.valor ?? "—"} ·
          SP/SADT
        </p>
      </div>
      <div className="divide-y">
        <Linha
          id={cab?.id}
          pergunta="Guia identificada no lote"
          resposta={cab?.campos[1]?.valor ?? "—"}
          ok={Boolean(cab)}
        />
        {faltas.length === 0 ? (
          <Linha id={undefined} pergunta="Campos exigidos preenchidos" resposta="Sim" ok />
        ) : (
          faltas.map((c) => (
            <Linha key={c.id} id={c.id} pergunta={c.local} resposta="Não preenchido" ok={false} />
          ))
        )}
        <Linha
          id={atraso?.id}
          pergunta="Lote enviado no prazo"
          resposta={atraso ? "Não" : "Sim"}
          ok={!atraso}
          detalhe={atraso?.texto}
        />
        {proc ? (
          <Linha
            id={proc.id}
            pergunta={`Procedimento TUSS ${proc.campos[0]?.valor}`}
            resposta={proc.campos[1]?.valor ?? "—"}
            ok
            detalhe="Valor apresentado"
          />
        ) : null}
      </div>
    </div>
  );
}

const VARIANTES_GUIA = [
  { id: "A", nome: "Resumo", C: GuiaResumo },
  { id: "B", nome: "Formulário em faixas", C: GuiaFaixas },
  { id: "C", nome: "Conferência", C: GuiaConferencia },
  { id: "hoje", nome: "Hoje (caixas)", C: DocGuia },
] as const;
type IdGuia = (typeof VARIANTES_GUIA)[number]["id"];

const lerGuia = (): IdGuia => {
  const v = new URLSearchParams(location.search).get("guia");
  return VARIANTES_GUIA.find((x) => x.id === v)?.id ?? "A";
};

function useVarianteGuia() {
  const [v, setV] = useState<IdGuia>(lerGuia);
  const ir = (passo: 1 | -1) => {
    const i = VARIANTES_GUIA.findIndex((x) => x.id === v);
    const prox = VARIANTES_GUIA[(i + passo + VARIANTES_GUIA.length) % VARIANTES_GUIA.length];
    if (!prox) return;
    const url = new URL(location.href);
    url.searchParams.set("guia", prox.id);
    history.replaceState(history.state, "", url);
    setV(prox.id);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: ir muda a cada render
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (digitando(e.target) || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") ir(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [v]);
  return { v, ir };
}

function BarraVariantes({ v, ir }: { v: IdGuia; ir: (p: 1 | -1) => void }) {
  if (import.meta.env.PROD) return null;
  const atual = VARIANTES_GUIA.find((x) => x.id === v);
  return (
    <div className="fixed right-6 bottom-20 z-50 flex items-center gap-1 rounded-full bg-foreground px-1.5 py-1 text-xs text-background shadow-lg">
      <button
        type="button"
        aria-label="Variante anterior (←)"
        onClick={() => ir(-1)}
        className="rounded-full p-1 hover:bg-background/15"
      >
        <ChevronLeft className="size-3.5" />
      </button>
      <span className="px-1 tabular-nums">
        Guia {atual?.id} — {atual?.nome}
      </span>
      <button
        type="button"
        aria-label="Próxima variante (→)"
        onClick={() => ir(1)}
        className="rounded-full p-1 hover:bg-background/15"
      >
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  );
}

function GuiaPrototipo({ ctx }: { ctx: Ctx }) {
  const { v, ir } = useVarianteGuia();
  const Atual = VARIANTES_GUIA.find((x) => x.id === v)?.C ?? GuiaResumo;
  return (
    <>
      <Atual ctx={ctx} />
      <BarraVariantes v={v} ir={ir} />
    </>
  );
}

function VarianteDocumento({ ctx, aba }: { ctx: Ctx; aba: Doc }) {
  return (
    <div className="p-4">
      <article className="rounded-lg border bg-background p-5 shadow-xs">
        {aba === "guia" ? <GuiaPrototipo ctx={ctx} /> : null}
        {aba === "demonstrativo" ? <DocDemonstrativo ctx={ctx} /> : null}
        {aba === "contrato" ? <DocContrato ctx={ctx} /> : null}
      </article>
    </div>
  );
}

// ——— Campos ———

function resumoDoc(cs: Citacao[]) {
  const faltas = cs.filter((c) => c.problema).length;
  const lidos = cs.length - faltas;
  const partes = [];
  if (lidos > 0) partes.push(`${lidos} ${lidos === 1 ? "lido" : "lidos"}`);
  if (faltas > 0) partes.push(`${faltas} ${faltas === 1 ? "pendência" : "pendências"}`);
  return partes.join(" · ");
}

function VarianteCampos({ ctx }: { ctx: Ctx }) {
  return (
    <div className="space-y-5 p-4">
      {ORDEM.map((doc) => {
        const cs = ctx.citacoes.filter((c) => c.doc === doc);
        if (cs.length === 0) return null;
        return (
          <section key={doc} className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground [&_svg]:size-3.5">
              {DOCS[doc].icone}
              {DOCS[doc].nome}
              <span className="ml-auto text-[11px] font-normal tabular-nums">{resumoDoc(cs)}</span>
            </h3>
            <ul className="divide-y overflow-hidden rounded-lg border bg-background text-[13px]">
              {cs.map((c) => {
                const linhas: Campo[] =
                  c.campos.length > 0 ? c.campos : [{ rotulo: c.local, valor: c.texto ?? "" }];
                return (
                  <li key={c.id}>
                    <Alvo id={c.id} ctx={ctx} className="space-y-1 px-3 py-2">
                      {linhas.map((campo) => (
                        <div key={campo.rotulo} className="flex items-baseline gap-3">
                          <span className="w-28 shrink-0 text-muted-foreground">
                            {campo.rotulo}
                          </span>
                          <span
                            className={cn(
                              "min-w-0 flex-1 tabular-nums",
                              campo.num && "text-right",
                              campo.forte && "font-semibold",
                              campo.falta && "font-medium text-warning-foreground",
                              c.campos.length === 0 && "leading-relaxed",
                            )}
                          >
                            {campo.valor}
                          </span>
                          <span className="self-center">
                            {campo.falta ? (
                              <span className="block size-1.5 rounded-full bg-warning">
                                <span className="sr-only">Atenção</span>
                              </span>
                            ) : (
                              <Check
                                aria-label="Lido do documento"
                                className="size-3.5 text-success"
                              />
                            )}
                          </span>
                        </div>
                      ))}
                    </Alvo>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ——— Painel ———

const CHAVE_VARIANTE = "recursa:painel-variante";
const VARIANTES: { id: Variante; nome: string }[] = [
  { id: "documento", nome: "Documento" },
  { id: "campos", nome: "Campos" },
];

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
  const [variante, setVariante] = useState<Variante>(() =>
    localStorage.getItem(CHAVE_VARIANTE) === "documento" ? "documento" : "campos",
  );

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
        ir(e.key === "ArrowDown" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [indice, citacoes.length]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando muda a citação ou a variação
  useEffect(() => {
    if (!atual) return;
    setAba(atual.doc);
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      document
        .getElementById(`doc-${atual.id}`)
        ?.scrollIntoView({ block: "nearest", behavior: semMovimento ? "auto" : "smooth" }),
    );
  }, [atual?.id, variante]);

  // Toda citação ativada (aqui, na conferência ou no texto) abre no documento.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só quando muda a citação
  useEffect(() => {
    if (atual) setVariante("documento");
  }, [atual?.id]);

  // Mouse numa pergunta mostra, por enquanto, o documento de onde ela vem.
  const doRealce = citacoes.find((c) => c.id === realce)?.doc;
  const abaVista = doRealce ?? aba;

  const ctx: Ctx = { citacoes, ativo, realce, onRealce, onAtivar, item };

  return (
    <div className="flex h-full flex-col bg-muted/30">
      <div className="flex items-center gap-2 border-b bg-background px-3 py-2">
        <fieldset className="flex rounded-md border-0 bg-muted p-0.5" aria-label="Variação">
          {VARIANTES.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={variante === v.id}
              onClick={() => {
                setVariante(v.id);
                localStorage.setItem(CHAVE_VARIANTE, v.id);
              }}
              className={cn(
                "rounded-[5px] px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                variante === v.id
                  ? "bg-background font-medium shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {v.nome}
            </button>
          ))}
        </fieldset>
        <div className="ml-auto flex items-center gap-0.5">
          <span className="mr-1 text-xs tabular-nums text-muted-foreground">
            {indice >= 0 ? `${indice + 1} de ${citacoes.length}` : `${citacoes.length} citações`}
          </span>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Citação anterior (↑)"
            onClick={() => ir(-1)}
          >
            <ChevronUp />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Próxima citação (↓)"
            onClick={() => ir(1)}
          >
            <ChevronDown />
          </Button>
        </div>
      </div>

      {variante === "documento" ? (
        <div className="flex items-center gap-1 border-b bg-background px-3" role="tablist">
          {ORDEM.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={aba === d}
              onClick={() => setAba(d)}
              className={cn(
                "relative -mb-px flex items-center gap-1.5 border-b-2 px-2 py-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5",
                aba === d
                  ? "border-foreground font-medium"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {DOCS[d].icone}
              {DOCS[d].nome}
              {atual && atual.doc === d && aba !== d ? (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-foreground/60" />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      <ScrollArea className="min-h-0 flex-1">
        {variante === "documento" ? <VarianteDocumento ctx={ctx} aba={abaVista} /> : null}
        {variante === "campos" ? (
          <VarianteCampos
            ctx={{
              ...ctx,
              // Escaneia em Campos; clicar abre o documento já no trecho.
              onAtivar,
            }}
          />
        ) : null}
      </ScrollArea>

      <p className="border-t bg-background px-4 py-1.5 text-[11px] text-muted-foreground">
        Documentos sintéticos · ↑↓ entre citações
      </p>
    </div>
  );
}

export function LabDocumento() {
  return <App basepath="/lab" lateral={(a) => <PainelDocumento {...a} />} />;
}
