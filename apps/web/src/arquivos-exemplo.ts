import type { ExemploLote } from "./api";
import { type Problema, lerLoteXml } from "./importar";

/**
 * Os exemplos da API viram arquivos para baixar, com o nome que o portal da operadora daria.
 * Na demo, baixa-se antes e arrasta-se para o painel, como a faturista faria com o lote real.
 */
export type ArquivoExemplo = {
  id: string;
  operadora: string;
  competencia: string | null;
  nomeLote: string;
  nomeDemonstrativo: string;
  exemplo: ExemploLote;
};

const numero = (id: string) => {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 99991;
  return String(h).padStart(6, "0");
};

export function arquivosExemplo(
  exemplos: readonly ExemploLote[],
  operadoras: ReadonlyMap<string, string>,
): ArquivoExemplo[] {
  return exemplos
    .map((e) => {
      const lido = lerLoteXml(e.xml);
      const lote = lido.ok ? lido.lote : null;
      const op = (lote?.registroANS && operadoras.get(lote.registroANS)) || "Operadora";
      const curto = op.replace(/^Operadora /, "").toUpperCase();
      const comp = lote?.competencia ?? null;
      const ym = comp?.replace("-", "") ?? "000000";
      return {
        id: e.id,
        operadora: op,
        competencia: comp,
        nomeLote: `TISS_${numero(e.id)}_${curto}_${ym}.xml`,
        nomeDemonstrativo: `demonstrativo_${curto}_${ym}.json`,
        exemplo: e,
      };
    })
    .sort((a, b) => (b.competencia ?? "").localeCompare(a.competencia ?? ""));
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

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const competenciaCurta = (c: string | null) => {
  if (!c) return "";
  const [ano, mes] = c.split("-");
  return `${MESES[Number(mes) - 1] ?? mes}/${ano}`;
};
export const guiaCurta = (g: string) => g.split("-").at(-1) ?? g;
