/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { contaDoItem } from "./documentos";

describe("conta do item", () => {
  test("C1: faturado − pago = glosado, lido do fato da glosa", () => {
    const conta = contaDoItem([
      {
        id: "fato:glosa:i1",
        dados: { valorFaturado: 10000, valorPagoDemonstrativo: 6000, valorGlosado: 4000 },
      },
    ]);
    expect(conta).toEqual({ faturado: 10000, pago: 6000, glosado: 4000 });
  });

  test("C2: recurso sem os dados (anterior à mudança) não tem conta", () => {
    expect(contaDoItem([{ id: "fato:glosa:i1" }])).toBeNull();
    expect(contaDoItem([{ id: "fato:glosa:i1", dados: { codigoGlosa: "1801" } }])).toBeNull();
    expect(contaDoItem([])).toBeNull();
  });
});
