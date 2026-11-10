/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { PagamentoDetalhado } from "./api";
import { descreverTaxa, modeloPagamentos } from "./modelo-pagamentos";

const pag = (taxaExito: number, valorPago: number): PagamentoDetalhado => ({
  recursoId: "r",
  itemId: "i",
  operadoraId: "op-alfa",
  resultado: "pago",
  valorPago,
  taxaExito,
  taxaRegistrada: Math.round(valorPago * taxaExito),
});

describe("percentual da taxa", () => {
  test("taxa não inteira mostra uma casa decimal em pt-BR; inteira não", () => {
    expect(modeloPagamentos([pag(0.125, 100000)]).linhas[0]?.taxa).toBe("12,5%");
    expect(modeloPagamentos([pag(0.125, 100000)]).linhas[0]?.conta).toBe(
      "R$ 1.000,00 × 12,5% = R$ 125,00",
    );
    expect(modeloPagamentos([pag(0.21, 100000)]).linhas[0]?.taxa).toBe("21%");
    expect(modeloPagamentos([pag(0.1, 100000)]).linhas[0]?.taxa).toBe("10%");
    expect(descreverTaxa(pag(0.125, 100000))).toContain("12,5%");
  });
});
