import type { OperadoraPort } from "../../../ports";

type RegraMotivo = { chance: number; fracao: number };

/** Regras SINTÉTICAS por código de glosa (sem relação com operadoras reais). */
const REGRAS: Readonly<Record<string, RegraMotivo>> = {
  "1801": { chance: 0.8, fracao: 1 },
  "1705": { chance: 0.6, fracao: 0.5 },
  "1001": { chance: 0.2, fracao: 1 },
};
const REGRA_PADRAO: RegraMotivo = { chance: 0.5, fracao: 1 };

/** FNV-1a 32 bits → número em [0,1). Determinístico, sem relógio nem Math.random. */
const unidade = (texto: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h / 2 ** 32;
};

/**
 * OperadoraPort determinístico: a decisão depende só de (seed, recursoId,
 * itemId, código da glosa). Decisão imediata, sem passagem de dias.
 */
export function criarOperadoraFake(opcoes: { seed?: number } = {}): OperadoraPort {
  const seed = opcoes.seed ?? 0;
  return {
    async decidirRecurso({ recursoId, glosa }) {
      const regra = REGRAS[glosa.codigoGlosa] ?? REGRA_PADRAO;
      const u = unidade(`${seed}|${recursoId}|${glosa.itemId}|${glosa.codigoGlosa}`);
      const valorPago = Math.min(glosa.valorGlosado, Math.round(glosa.valorGlosado * regra.fracao));
      if (
        !Number.isFinite(glosa.valorGlosado) ||
        glosa.valorGlosado <= 0 ||
        valorPago <= 0 ||
        u >= regra.chance
      ) {
        return { resultado: "negado", valorPago: 0 };
      }
      return { resultado: "pago", valorPago };
    },
  };
}
