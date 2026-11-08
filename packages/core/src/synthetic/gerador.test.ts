import { describe, expect, test } from "bun:test";
import { conciliar } from "../domain/conciliacao/conciliar";
import { validarContrato } from "../domain/validacao-contrato/validar";
import { gerarDados } from "./gerador";

describe("gerarDados", () => {
  const dados = gerarDados(42);

  test("A1: determinístico por seed", () => {
    expect(gerarDados(42)).toEqual(dados);
    expect(gerarDados(43)).not.toEqual(dados);
  });

  test("A2: estrutura e regras de dados sintéticos", () => {
    expect(dados.clinica.nome).toContain("SINTÉTICO");
    expect(dados.operadoras.length).toBe(3);
    expect(dados.contratos.length).toBe(3);
    for (const op of dados.operadoras) {
      expect(op.registroANS).toMatch(/^9999\d{2}$/);
      expect(op.nome).toContain("SINTÉTICO");
      expect(dados.contratos.filter((c) => c.operadoraId === op.id).length).toBe(1);
      const lotes = dados.lotes.filter((l) => l.operadoraId === op.id);
      expect(lotes.length).toBeGreaterThanOrEqual(2);
      for (const l of lotes) {
        expect(l.guias.length).toBeGreaterThanOrEqual(20);
        expect(l.guias.length).toBeLessThanOrEqual(40);
        for (const g of l.guias) {
          expect(g.campos?.numeroCarteira).toMatch(/^SINT-\d{5}$/);
          expect(g.itens.length).toBeGreaterThanOrEqual(1);
          const procs = g.itens.map((i) => i.codigoProcedimento);
          expect(new Set(procs).size).toBe(procs.length);
        }
      }
    }
    const ids = dados.lotes.flatMap((l) => l.guias.flatMap((g) => g.itens.map((i) => i.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("A3: 4 categorias presentes e ≥1 glosa por operadora", () => {
    const categorias = new Set(dados.gabarito.conciliacao.map((x) => x.categoria));
    expect(categorias).toEqual(
      new Set(["pago_integral", "pago_parcial", "glosado_integral", "nao_encontrado"]),
    );
    for (const op of dados.operadoras) {
      const loteIds = new Set(dados.lotes.filter((l) => l.operadoraId === op.id).map((l) => l.id));
      const glosas = dados.gabarito.conciliacao.filter(
        (x) => loteIds.has(x.loteId) && x.codigoGlosa !== undefined,
      );
      expect(glosas.length).toBeGreaterThan(0);
    }
  });

  test("A4: gabarito coincide com o conciliador do domínio", () => {
    for (const lote of dados.lotes) {
      const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
      const r = conciliar(lote, dem?.itens ?? []);
      if (r._tag !== "ok") throw new Error("conciliar falhou");
      const esperado = dados.gabarito.conciliacao.filter((x) => x.loteId === lote.id);
      expect(r.valor.length).toBe(esperado.length);
      for (const g of esperado) {
        const obtido = r.valor.find((x) => x.itemId === g.itemId);
        expect(obtido?.categoria).toBe(g.categoria);
        expect(obtido?.valorGlosado).toBe(g.valorGlosado);
        expect(obtido?.codigoGlosa).toBe(g.codigoGlosa);
      }
    }
  });

  test("A5: lotes gerados são válidos nas regras de contrato", () => {
    for (const lote of dados.lotes) {
      const contrato = dados.contratos.find((c) => c.operadoraId === lote.operadoraId);
      if (!contrato) throw new Error("sem contrato");
      const r = validarContrato(lote, contrato);
      expect(r._tag === "ok" ? r.valor : "erro").toEqual([]);
    }
  });

  test("distribuição por operadora é parametrizável", () => {
    const tudoPago = {
      categorias: { pago_integral: 1, pago_parcial: 0, glosado_integral: 0, nao_encontrado: 0 },
      motivos: { "1801": 1 },
    };
    const d = gerarDados(42, { distribuicoes: [tudoPago, tudoPago, tudoPago] });
    const glosas = d.gabarito.conciliacao.filter((x) => x.codigoGlosa !== undefined);
    // só a glosa forçada (1 por operadora), garantindo o critério 3
    expect(glosas.length).toBe(3);
    expect(d.gabarito.conciliacao.every((x) => x.categoria !== "nao_encontrado")).toBe(true);
  });
});
