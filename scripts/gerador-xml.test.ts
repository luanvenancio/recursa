import { describe, expect, test } from "bun:test";
import { gerarDados } from "../packages/core/src/synthetic/gerador";
import { serializarLoteXml } from "../packages/core/src/synthetic/xml-tiss";
import { validateTissXml } from "./spike-xsd";

describe("XML TISS dos lotes sintéticos", () => {
  test("A1: lotes de várias seeds passam no XSD oficial 4.03.00", async () => {
    for (const seed of [1, 42, 2026]) {
      const dados = gerarDados(seed);
      for (const lote of dados.lotes) {
        const r = await validateTissXml(serializarLoteXml(dados, lote));
        expect({ seed, lote: lote.id, erros: r.errors.map((e) => e.message) }).toEqual({
          seed,
          lote: lote.id,
          erros: [],
        });
        expect(r.valid).toBe(true);
      }
    }
  }, 60_000);

  test("A2: determinístico e reflete o lote (guias, valores, operadora)", () => {
    const dados = gerarDados(42);
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    const xml = serializarLoteXml(dados, lote);
    expect(serializarLoteXml(gerarDados(42), lote)).toBe(xml);
    expect(xml.match(/<ans:guiaSP-SADT>/g)?.length).toBe(lote.guias.length);
    const op = dados.operadoras.find((o) => o.id === lote.operadoraId);
    expect(xml).toContain(`<ans:registroANS>${op?.registroANS}</ans:registroANS>`);
    const primeira = lote.guias[0]?.itens[0];
    expect(xml).toContain(
      `<ans:valorUnitario>${((primeira?.valorFaturado ?? 0) / 100).toFixed(2)}</ans:valorUnitario>`,
    );
    expect(xml).toContain("<ans:Padrao>4.03.00</ans:Padrao>");
  });

  test("A3: operadora desconhecida lança erro explícito", () => {
    const dados = gerarDados(1);
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    expect(() => serializarLoteXml(dados, { ...lote, operadoraId: "x" })).toThrow();
  });
});
