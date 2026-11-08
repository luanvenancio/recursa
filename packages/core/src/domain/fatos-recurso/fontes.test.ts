import { expect, test } from "bun:test";
import { fontesInexistentes } from "./fontes";

const existe = (tipo: string, id: string) => tipo === "fato" && id === "fato:guia:G1";

test("A1: devolve as fontes que não existem no conjunto", () => {
  const ausentes = fontesInexistentes(
    [
      { texto: "a", fontes: [{ tipo: "fato", id: "fato:guia:G1" }] },
      {
        texto: "b",
        fontes: [
          { tipo: "fato", id: "fato:guia:G1" },
          { tipo: "fato", id: "fato:inventado" },
          { tipo: "regra", id: "fato:guia:G1" },
        ],
      },
    ],
    existe,
  );
  expect(ausentes).toEqual([
    { tipo: "fato", id: "fato:inventado" },
    { tipo: "regra", id: "fato:guia:G1" },
  ]);
  expect(
    fontesInexistentes([{ texto: "a", fontes: [{ tipo: "fato", id: "fato:guia:G1" }] }], existe),
  ).toEqual([]);
});
