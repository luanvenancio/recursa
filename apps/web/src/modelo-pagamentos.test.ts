/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { PagamentoDetalhado } from "./api";
import { descreverTaxa, modeloPagamentos } from "./modelo-pagamentos";

const pag = (over: Partial<PagamentoDetalhado>): PagamentoDetalhado => ({
  recursoId: "rec-a",
  itemId: "a",
  operadoraId: "op-alfa",
  resultado: "pago",
  valorPago: 100000,
  taxaExito: 0.21,
  taxaRegistrada: 21000,
  ...over,
});

describe("modeloPagamentos", () => {
  test("A3: lista vazia", () => {
    const m = modeloPagamentos([]);
    expect(m.linhas).toEqual([]);
    expect(m.resumo).toEqual({
      recursos: 0,
      pagos: 0,
      negados: 0,
      valorRecuperado: "R$ 0,00",
      taxaCobrada: "R$ 0,00",
      fica: "R$ 0,00",
    });
  });

  test("A3: totais e conta por linha", () => {
    const m = modeloPagamentos([
      pag({}),
      pag({
        recursoId: "rec-b",
        itemId: "b",
        operadoraId: "op-beta",
        valorPago: 50000,
        taxaExito: 0.1,
        taxaRegistrada: 5000,
      }),
      pag({
        recursoId: "rec-c",
        itemId: "c",
        resultado: "negado",
        valorPago: 0,
        taxaRegistrada: 0,
      }),
    ]);
    expect(m.resumo).toEqual({
      recursos: 3,
      pagos: 2,
      negados: 1,
      valorRecuperado: "R$ 1.500,00",
      taxaCobrada: "R$ 260,00",
      fica: "R$ 1.240,00",
    });
    expect(m.linhas[0]).toMatchObject({
      recursoId: "rec-a",
      operadora: "Vértice Saúde",
      resultado: "pago",
      valorPago: "R$ 1.000,00",
      taxa: "21%",
      taxaCobrada: "R$ 210,00",
      conta: "R$ 1.000,00 × 21% = R$ 210,00",
      confere: true,
    });
    expect(m.linhas[1]?.operadora).toBe("Maré Assistência");
    expect(m.linhas[2]).toMatchObject({
      resultado: "negado",
      conta: "Nada foi pago: sem taxa",
      confere: true,
    });
  });

  test("A3: taxa que não bate com valorPago × taxa do contrato é sinalizada", () => {
    const m = modeloPagamentos([pag({ taxaRegistrada: 20000 })]);
    expect(m.linhas[0]?.confere).toBe(false);
    // arredondamento para centavos inteiros conta como conferido
    const arred = modeloPagamentos([pag({ valorPago: 333, taxaExito: 0.15, taxaRegistrada: 50 })]);
    expect(arred.linhas[0]?.confere).toBe(true);
  });

  test("A3: operadora ausente não quebra", () => {
    expect(modeloPagamentos([pag({ operadoraId: null })]).linhas[0]?.operadora).toBe(
      "Operadora desconhecida",
    );
  });
});

describe("descreverTaxa", () => {
  test("A3: pago mostra taxa sobre o valor pago; nada pago não tem taxa", () => {
    expect(descreverTaxa({ valorPago: 100000, taxaExito: 0.21, taxaRegistrada: 21000 })).toBe(
      "Taxa de êxito cobrada: R$ 210,00 (21% de R$ 1.000,00 pagos).",
    );
    expect(descreverTaxa({ valorPago: 0, taxaExito: 0.21, taxaRegistrada: 0 })).toBe(
      "Nada foi pago, então não há taxa de êxito.",
    );
  });
});
