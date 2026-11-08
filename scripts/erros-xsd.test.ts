import { describe, expect, test } from "bun:test";
import { injetarErros } from "../packages/core/src/synthetic/erros";
import { gerarDados } from "../packages/core/src/synthetic/gerador";
import { validateTissXml } from "./spike-xsd";

describe("erros injetados contra o XSD oficial", () => {
  test("A3: só os lotes erro_schema falham no XSD, com localização", async () => {
    for (const seed of [42, 7]) {
      const dados = gerarDados(seed);
      for (const x of injetarErros(dados, seed)) {
        const r = await validateTissXml(x.xml);
        const esperadoValido = x.rotulo.esperado !== "erro_schema";
        expect({ lote: x.lote.id, valido: r.valid }).toEqual({
          lote: x.lote.id,
          valido: esperadoValido,
        });
        if (!esperadoValido) {
          expect(r.errors.some((e) => e.message.includes(x.rotulo.elemento ?? "?"))).toBe(true);
          expect(r.errors[0]?.loc?.lineNumber).toBeGreaterThan(0);
        }
      }
    }
  }, 120_000);
});
