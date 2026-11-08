import { describe, expect, test } from "bun:test";
import type { ItemDemonstrativo, Lote } from "../../contracts";
import { conciliar } from "./conciliar";

const lote = (operadoraId: string, itens: [string, string, number][]): Lote => ({
  id: `lote-${operadoraId}`,
  clinicaId: "c1",
  operadoraId,
  competencia: "2026-10",
  dataEnvio: "2026-10-15",
  guias: [
    {
      numero: "G1",
      itens: itens.map(([id, codigoProcedimento, valorFaturado]) => ({
        id,
        guiaNumero: "G1",
        codigoProcedimento,
        valorFaturado,
      })),
    },
  ],
});

const dem = (
  codigoProcedimento: string,
  valorPago: number,
  codigoGlosa?: string,
): ItemDemonstrativo => ({
  guiaNumero: "G1",
  codigoProcedimento,
  valorPago,
  ...(codigoGlosa ? { codigoGlosa } : {}),
});

const ok = <T, E>(r: { _tag: "ok"; valor: T } | { _tag: "erro"; erro: E }): T => {
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor;
};

describe("conciliar", () => {
  const l = lote("o1", [
    ["i1", "P1", 10000],
    ["i2", "P2", 10000],
    ["i3", "P3", 10000],
    ["i4", "P4", 10000],
  ]);
  const d = [dem("P1", 10000), dem("P2", 6000, "1801"), dem("P3", 0, "1705")];

  test("A1-A4: classifica as 4 categorias", () => {
    const r = ok(conciliar(l, d));
    const por = Object.fromEntries(r.map((x) => [x.itemId, x]));
    expect(por.i1?.categoria).toBe("pago_integral");
    expect(por.i2?.categoria).toBe("pago_parcial");
    expect(por.i2?.valorGlosado).toBe(4000);
    expect(por.i2?.codigoGlosa).toBe("1801");
    expect(por.i3?.categoria).toBe("glosado_integral");
    expect(por.i3?.valorGlosado).toBe(10000);
    expect(por.i3?.codigoGlosa).toBe("1705");
    expect(por.i4?.categoria).toBe("nao_encontrado");
  });

  test("A5: 3 operadoras, 100% dos itens classificados", () => {
    const categorias = new Set([
      "pago_integral",
      "pago_parcial",
      "glosado_integral",
      "nao_encontrado",
    ]);
    for (const op of ["o1", "o2", "o3"]) {
      const r = ok(
        conciliar(
          lote(op, [
            ["a", "P1", 100],
            ["b", "P2", 100],
          ]),
          [dem("P1", 100), dem("P2", 0, "1801")],
        ),
      );
      expect(r.length).toBe(2);
      for (const x of r) expect(categorias.has(x.categoria)).toBe(true);
    }
  });

  test("A6: glosa sem código ANS é erro", () => {
    const r = conciliar(lote("o1", [["i1", "P1", 100]]), [dem("P1", 50)]);
    expect(r._tag).toBe("erro");
  });

  test("A6: chave duplicada no demonstrativo é erro", () => {
    const r = conciliar(lote("o1", [["i1", "P1", 100]]), [dem("P1", 100), dem("P1", 100)]);
    expect(r._tag).toBe("erro");
  });

  test("A6: chave duplicada no faturado é erro", () => {
    const r = conciliar(
      lote("o1", [
        ["i1", "P1", 100],
        ["i2", "P1", 100],
      ]),
      [dem("P1", 100)],
    );
    expect(r._tag).toBe("erro");
  });
});
