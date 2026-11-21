/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Fila, ItemFila } from "./api";
import { filtrarPorOperadora, modeloFila, resumoPorOperadora } from "./modelo-fila";
import { resumoVazio } from "./resumo-vazio";

const item = (itemId: string, operadoraId: string, valorGlosado: number): ItemFila => ({
  itemId,
  loteId: "l",
  operadoraId,
  guiaNumero: "G",
  codigoGlosa: "1801",
  valorGlosado,
  chance: 0.5,
  urgencia: 0.5,
  score: 1,
  diasRestantes: 10,
  taxaExito: 0.2,
  retornoEsperado: 0,
  recomendacao: "vale",
});

const fila: Fila = {
  ativa: [
    item("a", "op-gama", 10000),
    item("b", "op-gama", 5050),
    item("c", "op-beta", 20000),
    item("d", "op-gama", 1),
  ],
  expirados: [],
  resumo: resumoVazio,
};

describe("resumoPorOperadora", () => {
  test("A1: conta itens e soma o valor glosado por operadora, na ordem em que aparecem na fila", () => {
    const r = resumoPorOperadora(modeloFila(fila).ativa);
    expect(r).toEqual([
      { id: "op-gama", rotulo: "Operadora Gama", itens: 3, valor: "R$ 150,51" },
      { id: "op-beta", rotulo: "Operadora Beta", itens: 1, valor: "R$ 200,00" },
    ]);
  });

  test("A2: fila vazia não tem operadoras", () => {
    expect(resumoPorOperadora([])).toEqual([]);
  });
});

describe("filtrarPorOperadora", () => {
  const linhas = modeloFila(fila).ativa;

  test("A3: null mantém tudo; um id mantém só aquela operadora", () => {
    expect(filtrarPorOperadora(linhas, null)).toEqual(linhas);
    expect(filtrarPorOperadora(linhas, "op-beta").map((l) => l.itemId)).toEqual(["c"]);
  });

  test("A4: filtrar não renumera: a posição continua sendo a da fila do domínio", () => {
    expect(filtrarPorOperadora(linhas, "op-gama").map((l) => l.posicao)).toEqual([1, 2, 4]);
  });

  test("A5: operadora sem itens devolve lista vazia", () => {
    expect(filtrarPorOperadora(linhas, "op-zeta")).toEqual([]);
  });
});
