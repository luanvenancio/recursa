/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Fila, ItemFila } from "./api";
import { formatarReais, modeloFila, rotuloOperadora } from "./modelo-fila";
import { resumoVazio } from "./resumo-vazio";

const item = (over: Partial<ItemFila>): ItemFila => ({
  itemId: "i",
  loteId: "l",
  operadoraId: "op-alfa",
  guiaNumero: "G1",
  codigoGlosa: "1801",
  valorGlosado: 123456,
  chance: 0.624,
  urgencia: 0.5,
  score: 100,
  diasRestantes: 30,
  taxaExito: 0.2,
  retornoEsperado: 0,
  recomendacao: "vale",
  ...over,
});

describe("formatação", () => {
  test("A2: reais em centavos e nome da operadora", () => {
    expect(formatarReais(123456)).toBe("R$ 1.234,56");
    expect(formatarReais(5)).toBe("R$ 0,05");
    expect(formatarReais(0)).toBe("R$ 0,00");
    expect(formatarReais(100000000)).toBe("R$ 1.000.000,00");
    expect(rotuloOperadora("op-alfa")).toBe("Operadora Alfa");
    expect(rotuloOperadora("xpto")).toBe("Operadora Xpto");
  });
});

describe("modeloFila", () => {
  test("A2: preserva a ordem recebida e numera as posições", () => {
    const fila: Fila = {
      ativa: [
        item({ itemId: "c", score: 300 }),
        item({ itemId: "a", score: 200 }),
        item({ itemId: "b", score: 100 }),
      ],
      expirados: [],
      resumo: resumoVazio,
    };
    const m = modeloFila(fila);
    expect(m.ativa.map((l) => l.itemId)).toEqual(["c", "a", "b"]);
    expect(m.ativa.map((l) => l.posicao)).toEqual([1, 2, 3]);
    expect(m.ativa[0]).toMatchObject({
      operadora: "Operadora Alfa",
      valor: "R$ 1.234,56",
      chance: "62%",
      guia: "G1",
      codigoGlosa: "1801",
    });
  });

  test("A2: níveis e rótulos de urgência por faixa de dias", () => {
    const de = (dias: number) =>
      modeloFila({ ativa: [item({ diasRestantes: dias })], expirados: [], resumo: resumoVazio })
        .ativa[0]?.urgencia;
    expect(de(0)).toEqual({ nivel: "alta", rotulo: "vence hoje" });
    expect(de(1)).toEqual({ nivel: "alta", rotulo: "vence em 1 dia" });
    expect(de(7)).toEqual({ nivel: "alta", rotulo: "vence em 7 dias" });
    expect(de(8)).toEqual({ nivel: "media", rotulo: "vence em 8 dias" });
    expect(de(20)).toEqual({ nivel: "media", rotulo: "vence em 20 dias" });
    expect(de(21)).toEqual({ nivel: "baixa", rotulo: "vence em 21 dias" });
  });

  test("A2: expirados ficam à parte com rótulo de prazo vencido", () => {
    const m = modeloFila({
      ativa: [],
      expirados: [
        item({ itemId: "x", diasRestantes: -1 }),
        item({ itemId: "y", diasRestantes: -12 }),
      ],
      resumo: resumoVazio,
    });
    expect(m.ativa).toEqual([]);
    expect(m.expirados.map((l) => l.urgencia)).toEqual([
      { nivel: "expirado", rotulo: "prazo vencido há 1 dia" },
      { nivel: "expirado", rotulo: "prazo vencido há 12 dias" },
    ]);
    expect(m.expirados.map((l) => l.posicao)).toEqual([1, 2]);
  });
});
