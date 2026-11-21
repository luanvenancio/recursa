/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Fila, ItemFila, PagamentoDetalhado } from "../api";
import { resumoVazio } from "../resumo-vazio";
import { calcularDinheiro, fatias } from "./dinheiro";

const item = (itemId: string, valorGlosado: number): ItemFila => ({
  itemId,
  loteId: "l",
  operadoraId: "op-gama",
  guiaNumero: "G",
  codigoGlosa: "1801",
  valorGlosado,
  chance: 0.4,
  urgencia: 0.5,
  score: 1,
  diasRestantes: 3,
  taxaExito: 0.2,
  retornoEsperado: 0,
  recomendacao: "vale",
});
const pag = (itemId: string, valorPago: number, taxaRegistrada: number): PagamentoDetalhado => ({
  recursoId: `rec-${itemId}`,
  itemId,
  operadoraId: "op-gama",
  resultado: valorPago > 0 ? "pago" : "negado",
  valorPago,
  taxaExito: 0.2,
  taxaRegistrada,
});

describe("calcularDinheiro", () => {
  test("A1: em jogo = fila ativa; perdido = expirados; nada recuperado ainda", () => {
    const fila: Fila = {
      ativa: [item("a", 1000), item("b", 500)],
      expirados: [item("x", 300)],
      resumo: resumoVazio,
    };
    const d = calcularDinheiro(fila, [], new Map());
    expect(d).toMatchObject({ emJogo: 1500, perdido: 300, recuperado: 0, total: 1800, fica: 0 });
    expect(d.proxima?.itemId).toBe("a");
    expect(d.expirados).toEqual({ itens: 1, valor: 300 });
  });

  test("A2: pago integral recupera; negado e pago parcial entram em perdido; taxa só sobre o pago", () => {
    const fila: Fila = { ativa: [item("c", 200)], expirados: [], resumo: resumoVazio };
    const valores = new Map([
      ["a", 1000],
      ["b", 600],
      ["c", 200],
    ]);
    const d = calcularDinheiro(fila, [pag("a", 1000, 200), pag("b", 0, 0)], valores);
    expect(d.recuperado).toBe(1000);
    expect(d.perdido).toBe(600);
    expect(d.emJogo).toBe(200);
    expect(d.taxa).toBe(200);
    expect(d.fica).toBe(800);
    expect(d.total).toBe(1800);
  });

  test("A3: pagamento de item sem valor conhecido não inventa perda", () => {
    const d = calcularDinheiro(
      { ativa: [], expirados: [], resumo: resumoVazio },
      [pag("z", 100, 20)],
      new Map(),
    );
    expect(d.perdido).toBe(0);
    expect(d.recuperado).toBe(100);
  });
});

describe("fatias", () => {
  test("A4: proporcional, com mínimo visível e zero quando não há nada", () => {
    expect(fatias({ recuperado: 0, emJogo: 0, perdido: 0, total: 0 })).toEqual({
      recuperado: 0,
      emJogo: 0,
      perdido: 0,
    });
    const f = fatias({ recuperado: 1, emJogo: 900, perdido: 99, total: 1000 });
    expect(f.recuperado).toBe(1.5);
    expect(f.emJogo).toBeCloseTo(90);
    expect(f.perdido).toBeCloseTo(9.9);
  });
});
