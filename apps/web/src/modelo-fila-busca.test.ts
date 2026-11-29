/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ItemFila } from "./api";
import { casaBusca } from "./modelo-fila";

const item = {
  guiaNumero: "G-0021",
  codigoGlosa: "1801",
  motivoGlosa: "Autorização prévia não localizada",
  operadoraId: "op-gama",
} as ItemFila;

describe("casaBusca", () => {
  test("operadora sem acento e em minúscula", () => {
    expect(casaBusca(item, "ipe")).toBe(true);
    expect(casaBusca(item, "IPÊ SAÚDE")).toBe(true);
  });
  test("motivo como aparece na tabela", () => {
    expect(casaBusca(item, "autorizacao previa")).toBe(true);
  });
  test("guia e código", () => {
    expect(casaBusca(item, "g-0021")).toBe(true);
    expect(casaBusca(item, "1801")).toBe(true);
  });
  test("vazia casa tudo; outra coisa não casa", () => {
    expect(casaBusca(item, "  ")).toBe(true);
    expect(casaBusca(item, "vertice")).toBe(false);
  });
});
