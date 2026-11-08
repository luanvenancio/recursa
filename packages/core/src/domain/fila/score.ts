import type { Centavos } from "../../contracts";
import { type Result, erro, ok } from "../result";

/**
 * Score da fila de recurso: valorGlosado × chance × urgência.
 *
 * chance = baseMotivo × historico × penalidadeReincidencia (todos em [0,1])
 *  - baseMotivo: tabela SINTÉTICA por código de glosa; código fora da tabela usa 0,5.
 *  - historico: (exitos + 1) / (recursos + 2), suavização de Laplace sobre o
 *    histórico clínica-operadora (sem histórico => 0,5).
 *  - penalidadeReincidencia: 0,8^reincidencias, com piso de 0,3.
 *
 * urgência = 0,1 + 0,9 × (1 − diasRestantes / prazoRecursoDias), limitada a [0,1].
 * No último dia (diasRestantes = 0) vale 1. Com diasRestantes < 0 o item expirou
 * e sai da fila ativa.
 */
export const BASE_MOTIVO: Readonly<Record<string, number>> = {
  "1801": 0.8,
  "1705": 0.6,
  "1001": 0.3,
};
export const BASE_MOTIVO_PADRAO = 0.5;
export const PENALIDADE_REINCIDENCIA = 0.8;
export const PISO_PENALIDADE = 0.3;
const URGENCIA_MINIMA = 0.1;

export type EntradaFila = {
  itemId: string;
  codigoGlosa: string;
  valorGlosado: Centavos;
  /** Dias até o fim do prazo de recurso; negativo = prazo vencido. */
  diasRestantes: number;
  prazoRecursoDias: number;
  historico: { recursos: number; exitos: number };
  /** Quantas vezes o mesmo motivo já ocorreu antes para esta clínica-operadora. */
  reincidencias: number;
};

export type ItemFila = {
  itemId: string;
  valorGlosado: Centavos;
  chance: number;
  urgencia: number;
  score: number;
};

export type Fila = { ativa: ItemFila[]; expirados: ItemFila[] };

export type ErroFila = { tipo: "entrada_invalida"; itemId: string; motivo: string };

const invalida = (e: EntradaFila): string | null => {
  const numeros = [
    e.valorGlosado,
    e.diasRestantes,
    e.prazoRecursoDias,
    e.reincidencias,
    e.historico.recursos,
    e.historico.exitos,
  ];
  if (!numeros.every(Number.isFinite)) return "numero nao finito";
  if (e.valorGlosado < 0) return "valorGlosado negativo";
  if (e.prazoRecursoDias <= 0) return "prazoRecursoDias deve ser positivo";
  if (e.reincidencias < 0) return "reincidencias negativo";
  if (e.historico.recursos < 0 || e.historico.exitos < 0) return "historico negativo";
  if (e.historico.exitos > e.historico.recursos) return "exitos maior que recursos";
  return null;
};

const pontuar = (e: EntradaFila): ItemFila => {
  const base = BASE_MOTIVO[e.codigoGlosa] ?? BASE_MOTIVO_PADRAO;
  const historico = (e.historico.exitos + 1) / (e.historico.recursos + 2);
  const penalidade = Math.max(PISO_PENALIDADE, PENALIDADE_REINCIDENCIA ** e.reincidencias);
  const chance = base * historico * penalidade;
  const bruta =
    URGENCIA_MINIMA + (1 - URGENCIA_MINIMA) * (1 - e.diasRestantes / e.prazoRecursoDias);
  const urgencia = Math.min(1, Math.max(URGENCIA_MINIMA, bruta));
  return {
    itemId: e.itemId,
    valorGlosado: e.valorGlosado,
    chance,
    urgencia,
    score: e.valorGlosado * chance * urgencia,
  };
};

const porScoreDesc = (a: ItemFila, b: ItemFila) =>
  b.score - a.score || (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0);

export function montarFila(entradas: readonly EntradaFila[]): Result<Fila, ErroFila> {
  const ativa: ItemFila[] = [];
  const expirados: ItemFila[] = [];
  for (const e of entradas) {
    const motivo = invalida(e);
    if (motivo) return erro({ tipo: "entrada_invalida", itemId: e.itemId, motivo });
    (e.diasRestantes < 0 ? expirados : ativa).push(pontuar(e));
  }
  return ok({ ativa: ativa.sort(porScoreDesc), expirados: expirados.sort(porScoreDesc) });
}
