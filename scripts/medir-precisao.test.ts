import { describe, expect, test } from "bun:test";
import { formatar, medir, perfeito } from "./medir-precisao";

// Validador XSD de mentira: lê a marca deixada pelas mutações de schema.
const contar = (xml: string, tag: string) => xml.split(`<ans:${tag}>`).length - 1;
const fiel = async (xml: string) => ({
  valid:
    !xml.includes("<ans:valorUnitario>abc<") &&
    !xml.includes("9.99.99") &&
    contar(xml, "numeroGuiaPrestador") === contar(xml, "guiaSP-SADT"),
});

describe("medir precisão e recall", () => {
  test("A1: validador fiel ao rótulo dá 100% em tudo", async () => {
    const r = await medir([0, 1, 2], fiel);
    expect(r.xsd.precisao).toBe(1);
    expect(r.xsd.recall).toBe(1);
    expect(r.contratoLote.precisao).toBe(1);
    expect(r.contratoLote.recall).toBe(1);
    expect(r.contratoViolacao.precisao).toBe(1);
    expect(r.contratoViolacao.recall).toBe(1);
    for (const c of Object.values(r.conciliacao)) {
      expect(c.precisao).toBe(1);
      expect(c.recall).toBe(1);
    }
    expect(Object.keys(r.conciliacao).sort()).toEqual([
      "glosado_integral",
      "nao_encontrado",
      "pago_integral",
      "pago_parcial",
    ]);
  });

  test("A2: a medição detecta validador que erra", async () => {
    const nunca = await medir([0], async () => ({ valid: true }));
    expect(nunca.xsd.recall).toBe(0);
    expect(nunca.xsd.precisao).toBeNull();
    const sempre = await medir([0], async () => ({ valid: false }));
    expect(sempre.xsd.recall).toBe(1);
    expect(sempre.xsd.precisao).toBeLessThan(1);
  });

  test("A3: relatório lista todas as métricas", async () => {
    const texto = formatar(await medir([0], fiel));
    for (const termo of [
      "XSD",
      "Contrato (lote)",
      "Contrato (violação)",
      "pago_integral",
      "pago_parcial",
      "glosado_integral",
      "nao_encontrado",
    ]) {
      expect(texto).toContain(termo);
    }
  });

  test("sem seeds a medição não é considerada perfeita", async () => {
    expect(perfeito(await medir([], fiel))).toBe(false);
    expect(perfeito(await medir([0], fiel))).toBe(true);
  });
});
