import { describe, expect, test } from "bun:test";
import type { Glosa } from "../contracts";
import {
  type Clock,
  type LlmPort,
  type OperadoraPort,
  type PaymentPort,
  type RepositoryPorts,
  recursoLlmSaidaSchema,
} from "./index";

const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 4000 };

describe("ports", () => {
  test("A1: schema da saída do LlmPort acessível por ports", () => {
    const saida = {
      carta: "c",
      xml: "<x/>",
      afirmacoes: [{ texto: "t", fontes: [{ tipo: "fato", id: "fato:guia:G1" }] }],
      justificativa: [{ tipo: "ref", fonteId: "fato:guia:G1", texto: "G1" }],
    };
    expect(recursoLlmSaidaSchema.safeParse(saida).success).toBe(true);
  });

  test("A2: implementações em memória satisfazem as interfaces", async () => {
    const clock: Clock = { hoje: () => "2026-11-08", agora: () => "2026-11-08T10:00:00Z" };
    const llm: LlmPort = { redigirRecurso: async () => ({ carta: "c" }) };
    const operadora: OperadoraPort = {
      decidirRecurso: async ({ glosa: g }) => ({ resultado: "pago", valorPago: g.valorGlosado }),
    };
    const payment: PaymentPort = {
      registrarTaxaExito: async ({ recursoId, valorPago, taxaExito }) => ({
        recursoId,
        valorPago,
        taxaExito,
        taxaRegistrada: Math.round(valorPago * taxaExito),
      }),
    };
    const vazio = { salvar: async () => {}, buscar: async () => null, listar: async () => [] };
    const repos: RepositoryPorts = {
      lotes: vazio,
      contratos: { buscar: async () => null },
      glosas: {
        salvar: async () => {},
        listarPorLote: async () => [],
        buscarPorItem: async () => null,
      },
      recursos: vazio,
      historico: {
        obter: async () => ({ recursos: 0, exitos: 0 }),
        reincidencias: async () => 0,
      },
      pagamentos: { salvar: async () => {}, listar: async () => [] },
    };

    expect(clock.hoje()).toBe("2026-11-08");
    expect(await llm.redigirRecurso({ glosa, fatos: [] })).toEqual({ carta: "c" });
    expect(await operadora.decidirRecurso({ recursoId: "r1", glosa })).toEqual({
      resultado: "pago",
      valorPago: 4000,
    });
    const reg = await payment.registrarTaxaExito({
      recursoId: "r1",
      valorPago: 4000,
      taxaExito: 0.2,
    });
    expect(reg.taxaRegistrada).toBe(800);
    expect(await repos.lotes.buscar("l1")).toBeNull();
  });
});
