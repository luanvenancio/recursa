import { expect, test } from "bun:test";
import type { ItemDemonstrativo, Lote } from "../../contracts";
import { demonstrativoSemCorrespondencia } from "./sem-correspondencia";

const lote: Lote = {
  id: "l",
  clinicaId: "c",
  operadoraId: "o",
  competencia: "2026-10",
  dataEnvio: "2026-11-05",
  guias: [
    {
      numero: "G1",
      itens: [{ id: "i", guiaNumero: "G1", codigoProcedimento: "P1", valorFaturado: 100 }],
    },
  ],
};

test("devolve só as linhas sem item faturado correspondente", () => {
  const dem: ItemDemonstrativo[] = [
    { guiaNumero: "G1", codigoProcedimento: "P1", valorPago: 100 },
    { guiaNumero: "G1", codigoProcedimento: "P9", valorPago: 10 },
    { guiaNumero: "G2", codigoProcedimento: "P1", valorPago: 10 },
  ];
  expect(demonstrativoSemCorrespondencia(lote, dem)).toEqual(dem.slice(1));
  expect(demonstrativoSemCorrespondencia(lote, [])).toEqual([]);
});
