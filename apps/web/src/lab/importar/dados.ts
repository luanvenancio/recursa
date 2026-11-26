import type { ExemploLote } from "../../api";
import { type Problema, lerLoteXml } from "../../importar";

/**
 * PROTÓTIPO (/lab, variantes do "Importar lote"). Os exemplos da API viram "arquivos recebidos":
 * nome de arquivo como o portal da operadora entrega, data de recebimento e números do próprio
 * lote. Nada diz se o arquivo vai passar ou não: isso aparece só ao conferir.
 */
export type ArquivoRecebido = {
  id: string;
  operadora: string;
  competencia: string | null;
  nomeLote: string;
  nomeDemonstrativo: string;
  /** "05/11": quando o demonstrativo chegou (envio do lote + prazo típico de análise). */
  recebido: string;
  recebidoIso: string;
  guias: number;
  faturado: number;
  exemplo: ExemploLote;
};

const numero = (id: string) => {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return String(h).padStart(6, "0");
};

const somarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

export function arquivosRecebidos(
  exemplos: readonly ExemploLote[],
  operadoras: ReadonlyMap<string, string>,
): ArquivoRecebido[] {
  return exemplos
    .map((e) => {
      const lido = lerLoteXml(e.xml);
      const lote = lido.ok ? lido.lote : null;
      const op = (lote?.registroANS && operadoras.get(lote.registroANS)) || "Operadora";
      const curto = op.replace(/^Operadora /, "").toUpperCase();
      const comp = lote?.competencia ?? null;
      const ym = comp?.replace("-", "") ?? "000000";
      const envio = /<(?:\w+:)?dataRegistroTransacao>([^<]+)</.exec(e.xml)?.[1] ?? "2026-11-01";
      const recebidoIso = somarDias(envio, 25);
      const [, mes, dia] = recebidoIso.split("-");
      return {
        id: e.id,
        operadora: op,
        competencia: comp,
        nomeLote: `TISS_${numero(e.id)}_${curto}_${ym}.xml`,
        nomeDemonstrativo: `demonstrativo_${curto}_${ym}.json`,
        recebido: `${dia}/${mes}`,
        recebidoIso,
        guias: lote?.guias.length ?? 0,
        faturado: lote?.valorFaturado ?? 0,
        exemplo: e,
      };
    })
    .sort((a, b) => b.recebidoIso.localeCompare(a.recebidoIso));
}

/** O mesmo problema em várias guias vira uma linha só: "Falta a indicação clínica em 3 guias". */
export type GrupoProblema = { texto: string; guias: string[]; tecnicos: string[] };

export function agruparPorProblema(ps: readonly Problema[]): GrupoProblema[] {
  const grupos = new Map<string, GrupoProblema>();
  for (const p of ps) {
    const g = grupos.get(p.texto) ?? { texto: p.texto, guias: [], tecnicos: [] };
    if (p.guia && !g.guias.includes(p.guia)) g.guias.push(p.guia);
    if (!g.tecnicos.includes(p.tecnico)) g.tecnicos.push(p.tecnico);
    grupos.set(p.texto, g);
  }
  // Problemas do lote inteiro (sem guia) primeiro.
  return [...grupos.values()].sort((a, b) => a.guias.length - b.guias.length);
}

export const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
export const competenciaCurta = (c: string | null) => {
  if (!c) return "";
  const [ano, mes] = c.split("-");
  return `${MESES[Number(mes) - 1] ?? mes}/${ano}`;
};
export const guiaCurta = (g: string) => g.split("-").at(-1) ?? g;
