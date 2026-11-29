/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { PagamentoDetalhado } from "./api";
import { doMes, mesesComPagamento, movimentos, porOperadora, totais } from "./modelo-pagamentos";

const pag = (over: Partial<PagamentoDetalhado>): PagamentoDetalhado => ({
  recursoId: "r",
  itemId: "i",
  operadoraId: "op-alfa",
  resultado: "pago",
  valorPago: 100000,
  taxaExito: 0.2,
  taxaRegistrada: 20000,
  guiaNumero: "PRESTADOR-2026-004812",
  codigoGlosa: "1801",
  pagoEm: "2026-11-24",
  ...over,
});

const lista = [
  pag({ recursoId: "a" }),
  pag({ recursoId: "b", valorPago: 0, taxaRegistrada: 0, resultado: "negado" }),
  pag({
    recursoId: "c",
    operadoraId: "op-beta",
    valorPago: 50000,
    taxaExito: 0.1,
    taxaRegistrada: 5000,
    pagoEm: "2026-10-03",
  }),
];

const { pagoEm: _, ...semData } = pag({ recursoId: "d" });

describe("extrato de pagamentos", () => {
  test("ficou = recuperado − taxa, por linha e no total", () => {
    const m = movimentos(lista);
    expect(m[0]?.ficou).toBe(80000);
    expect(totais(m)).toEqual({ recuperado: 150000, taxa: 25000, ficou: 125000 });
  });

  test("guia curta como na tabela de Glosas; sem guia vira —", () => {
    expect(movimentos(lista)[0]?.guia).toBe("004812");
    expect(movimentos([pag({ guiaNumero: null })])[0]?.guia).toBe("—");
  });

  test("meses do mais recente ao mais antigo; registro sem data fica fora", () => {
    const m = movimentos([...lista, semData]);
    expect(mesesComPagamento(m)).toEqual(["2026-11", "2026-10"]);
    expect(doMes(m, "2026-10").map((x) => x.recursoId)).toEqual(["c"]);
    expect(doMes(m, "todos")).toHaveLength(4);
  });

  test("grupos: quem deixou mais primeiro; não pago no fim do grupo", () => {
    const g = porOperadora(movimentos(lista));
    expect(g.map((x) => x.operadoraId)).toEqual(["op-alfa", "op-beta"]);
    expect(g[0]?.movimentos.map((x) => x.recursoId)).toEqual(["a", "b"]);
    expect(g[0]?.ficou).toBe(80000);
  });
});
