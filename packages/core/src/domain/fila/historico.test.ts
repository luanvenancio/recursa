import { expect, test } from "bun:test";
import { derivarHistorico } from "./historico";

test("soma semente e respondidos; êxito só para pago; reincidência por código", () => {
  const r = derivarHistorico(
    { recursos: 8, exitos: 3 },
    1,
    [
      { pago: true, codigoGlosa: "1801" },
      { pago: false, codigoGlosa: "1801" },
      { pago: true, codigoGlosa: "1705" },
    ],
    "1801",
  );
  expect(r).toEqual({ historico: { recursos: 11, exitos: 5 }, reincidencias: 3 });
});

test("sem respondidos devolve a semente", () => {
  expect(derivarHistorico({ recursos: 2, exitos: 1 }, 0, [], "1801")).toEqual({
    historico: { recursos: 2, exitos: 1 },
    reincidencias: 0,
  });
});
