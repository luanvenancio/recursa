import { expect, test } from "bun:test";
import type { ItemConciliado } from "./conciliar";
import { derivarGlosas } from "./derivar-glosas";

const item = (over: Partial<ItemConciliado>): ItemConciliado => ({
  itemId: "i",
  guiaNumero: "G",
  categoria: "pago_integral",
  valorFaturado: 100,
  valorPago: 100,
  valorGlosado: 0,
  ...over,
});

test("só parcial e glosado integral viram glosa", () => {
  const glosas = derivarGlosas([
    item({ itemId: "a" }),
    item({
      itemId: "b",
      categoria: "pago_parcial",
      valorPago: 60,
      valorGlosado: 40,
      codigoGlosa: "1801",
    }),
    item({
      itemId: "c",
      categoria: "glosado_integral",
      valorPago: 0,
      valorGlosado: 100,
      codigoGlosa: "1705",
    }),
    item({ itemId: "d", categoria: "nao_encontrado", valorPago: 0 }),
  ]);
  expect(glosas).toEqual([
    { itemId: "b", guiaNumero: "G", codigoGlosa: "1801", valorGlosado: 40 },
    { itemId: "c", guiaNumero: "G", codigoGlosa: "1705", valorGlosado: 100 },
  ]);
});
