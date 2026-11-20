import type { ResumoFila } from "./api";

/** Resumo neutro para testes que só olham a ordem e os campos de cada linha. */
export const resumoVazio: ResumoFila = {
  corte: 8000,
  janelaDias: 7,
  vencendo: { itens: 0, valor: 0 },
  vale: { itens: 0, valor: 0, retornoEsperado: 0 },
  naoCompensa: { itens: 0, valor: 0, retornoEsperado: 0 },
  estimativa: 0,
};
