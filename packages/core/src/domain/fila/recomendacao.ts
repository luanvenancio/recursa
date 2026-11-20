import type { Centavos } from "../../contracts";

/**
 * Recomendação "vale recorrer / não compensa". A fila continua ordenada pelo score; isto
 * só separa o que entra no trabalho da faturista do que rende pouco demais para o esforço.
 *
 * O corte é sobre o retorno esperado (valor glosado × chance de êxito). O padrão de
 * R$ 80,00 é PALPITE NOSSO, sem dado brasileiro por trás, calibrado nos dados sintéticos.
 * Por isso o corte é parâmetro e a tela o mostra: a faturista pode mudar ou recorrer mesmo assim.
 */
export const CORTE_PADRAO: Centavos = 8000;
/** Janela do aviso "vencem em N dias" no topo da tela. */
export const JANELA_URGENTE_DIAS = 7;

export type Recomendacao = "vale" | "nao_compensa";

export const retornoEsperado = (valorGlosado: Centavos, chance: number): Centavos =>
  Math.round(valorGlosado * chance);

export const recomendar = (retorno: Centavos, corte: Centavos): Recomendacao =>
  retorno >= corte ? "vale" : "nao_compensa";

export type Grupo = { itens: number; valor: Centavos; retornoEsperado: Centavos };

export type ResumoFila = {
  /** Corte aplicado, em centavos de retorno esperado. */
  corte: Centavos;
  janelaDias: number;
  /** Glosas ativas cujo prazo acaba dentro da janela: fato do contrato, não estimativa. */
  vencendo: { itens: number; valor: Centavos };
  vale: Grupo;
  naoCompensa: Grupo;
  /** Estimativa de recuperação se tudo que "vale" for recorrido (soma do retorno esperado). */
  estimativa: Centavos;
};

type ItemResumo = {
  valorGlosado: Centavos;
  chance: number;
  /** Dias até o fim do prazo; a fila ativa só tem valores >= 0. */
  diasRestantes: number;
};

const agrupar = (itens: readonly ItemResumo[]): Grupo => ({
  itens: itens.length,
  valor: itens.reduce((s, i) => s + i.valorGlosado, 0),
  retornoEsperado: itens.reduce((s, i) => s + retornoEsperado(i.valorGlosado, i.chance), 0),
});

/** Agregados do topo da tela, calculados sobre a fila ativa. */
export function resumirFila(
  ativa: readonly ItemResumo[],
  corte: Centavos = CORTE_PADRAO,
  janelaDias: number = JANELA_URGENTE_DIAS,
): ResumoFila {
  const classe = (i: ItemResumo) => recomendar(retornoEsperado(i.valorGlosado, i.chance), corte);
  const vale = agrupar(ativa.filter((i) => classe(i) === "vale"));
  const urgentes = ativa.filter((i) => i.diasRestantes <= janelaDias);
  return {
    corte,
    janelaDias,
    vencendo: { itens: urgentes.length, valor: urgentes.reduce((s, i) => s + i.valorGlosado, 0) },
    vale,
    naoCompensa: agrupar(ativa.filter((i) => classe(i) === "nao_compensa")),
    estimativa: vale.retornoEsperado,
  };
}
