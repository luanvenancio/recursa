import { describe, expect, test } from "bun:test";
import type { ItemFila } from "./api";
import { resumoLoteNaFila } from "./modelos";

const item = (p: Partial<ItemFila>): ItemFila => ({
  itemId: "i",
  loteId: "L1",
  operadoraId: "alfa",
  guiaNumero: "G1",
  codigoGlosa: "1801",
  valorGlosado: 10000,
  chance: 0.5,
  urgencia: 0,
  score: 0,
  diasRestantes: 10,
  taxaExito: 0.2,
  retornoEsperado: 5000,
  recomendacao: "vale",
  ...p,
});

describe("resumoLoteNaFila", () => {
  test("soma só as glosas do lote que ainda dá para recorrer; vencidas à parte", () => {
    const fila = {
      ativa: [
        item({}),
        item({ recomendacao: "nao_compensa", retornoEsperado: 1000 }),
        item({ loteId: "L2" }),
      ],
      expirados: [item({ valorGlosado: 2000, retornoEsperado: 0, recomendacao: "nao_compensa" })],
    };
    expect(resumoLoteNaFila(fila, "L1")).toEqual({
      glosas: 2,
      valorGlosado: 20000,
      retornoEsperado: 6000,
      valem: 1,
      vencidas: { itens: 1, valor: 2000 },
      operadoraId: "alfa",
    });
  });
  test("lote só com glosas vencidas: nada na fila, mas a operadora vem das vencidas", () => {
    const fila = { ativa: [], expirados: [item({ operadoraId: "beta" })] };
    expect(resumoLoteNaFila(fila, "L1")).toMatchObject({
      glosas: 0,
      valem: 0,
      vencidas: { itens: 1, valor: 10000 },
      operadoraId: "beta",
    });
  });
  test("lote sem glosas", () => {
    expect(resumoLoteNaFila({ ativa: [], expirados: [] }, "L1")).toEqual({
      glosas: 0,
      valorGlosado: 0,
      retornoEsperado: 0,
      valem: 0,
      vencidas: { itens: 0, valor: 0 },
      operadoraId: null,
    });
  });
});
