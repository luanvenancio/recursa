import { describe, expect, test } from "bun:test";
import type { Contrato, Glosa, Lote, Recurso } from "../../contracts";
import { criarClockFake } from "./clock-fake";
import { criarPaymentFake } from "./payment-fake";
import { criarRepositoriosFake } from "./repositorios-fake";

const contrato = (operadoraId: string, taxaExito: number): Contrato => ({
  clinicaId: "c1",
  operadoraId,
  prazoEnvioDias: 30,
  prazoRecursoDias: 60,
  taxaExito,
  camposObrigatorios: [],
  clausulas: [],
});
const lote: Lote = {
  id: "l1",
  clinicaId: "c1",
  operadoraId: "o1",
  competencia: "2026-10",
  dataEnvio: "2026-11-10",
  guias: [],
};
const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 4000 };
const recurso: Recurso = {
  id: "r1",
  itemId: "i1",
  status: "rascunho",
  carta: "c",
  xml: "<x/>",
  afirmacoes: [],
};

describe("PaymentPort fake", () => {
  const pay = criarPaymentFake();

  test("A1: taxaRegistrada == valorPago × taxa do contrato", async () => {
    const a = await pay.registrarTaxaExito({ recursoId: "r1", valorPago: 10000, taxaExito: 0.2 });
    const b = await pay.registrarTaxaExito({ recursoId: "r2", valorPago: 10000, taxaExito: 0.15 });
    expect(a).toEqual({ recursoId: "r1", valorPago: 10000, taxaExito: 0.2, taxaRegistrada: 2000 });
    expect(b.taxaRegistrada).toBe(1500);
    expect(a.taxaRegistrada).not.toBe(b.taxaRegistrada);
  });

  test("A1: arredonda para centavos inteiros e rejeita entrada inválida", async () => {
    const r = await pay.registrarTaxaExito({ recursoId: "r1", valorPago: 333, taxaExito: 0.15 });
    expect(r.taxaRegistrada).toBe(50);
    await expect(
      pay.registrarTaxaExito({ recursoId: "r1", valorPago: -1, taxaExito: 0.2 }),
    ).rejects.toThrow();
    await expect(
      pay.registrarTaxaExito({ recursoId: "r1", valorPago: 100, taxaExito: 1.5 }),
    ).rejects.toThrow();
    await expect(
      pay.registrarTaxaExito({ recursoId: "r1", valorPago: Number.NaN, taxaExito: 0.2 }),
    ).rejects.toThrow();
  });
});

describe("RepositoryPorts fake", () => {
  test("A2: salvar, buscar e listar; ausente é null", async () => {
    const repos = criarRepositoriosFake();
    expect(await repos.lotes.buscar("l1")).toBeNull();
    await repos.lotes.salvar(lote);
    expect(await repos.lotes.buscar("l1")).toEqual(lote);
    expect((await repos.lotes.listar()).length).toBe(1);

    await repos.glosas.salvar("l1", [glosa]);
    expect(await repos.glosas.listarPorLote("l1")).toEqual([glosa]);
    expect(await repos.glosas.listarPorLote("outro")).toEqual([]);
    expect(await repos.glosas.buscarPorItem("i1")).toEqual(glosa);
    expect(await repos.glosas.buscarPorItem("zz")).toBeNull();
    await repos.glosas.salvar("l1", []);
    expect(await repos.glosas.buscarPorItem("i1")).toBeNull();

    await repos.recursos.salvar(recurso);
    await repos.recursos.salvar({ ...recurso, status: "aprovado" });
    expect((await repos.recursos.buscar("r1"))?.status).toBe("aprovado");
    expect((await repos.recursos.listar()).length).toBe(1);

    const reg = { recursoId: "r1", valorPago: 100, taxaExito: 0.2, taxaRegistrada: 20 };
    await repos.pagamentos.salvar(reg);
    expect(await repos.pagamentos.listar()).toEqual([reg]);
  });

  test("A2: não vaza referências", async () => {
    const repos = criarRepositoriosFake();
    const mutavel: Lote = { ...lote };
    await repos.lotes.salvar(mutavel);
    mutavel.competencia = "1999-01";
    const lido = await repos.lotes.buscar("l1");
    expect(lido?.competencia).toBe("2026-10");
    if (lido) lido.competencia = "1888-01";
    expect((await repos.lotes.buscar("l1"))?.competencia).toBe("2026-10");
  });

  test("A3: semente alimenta lotes, contratos e histórico", async () => {
    const repos = criarRepositoriosFake({
      lotes: [lote],
      contratos: [contrato("o1", 0.2), contrato("o2", 0.1)],
      historico: [{ clinicaId: "c1", operadoraId: "o1", recursos: 8, exitos: 3 }],
      reincidencias: [{ clinicaId: "c1", operadoraId: "o1", codigoGlosa: "1801", quantidade: 2 }],
    });
    expect((await repos.lotes.buscar("l1"))?.id).toBe("l1");
    expect((await repos.contratos.buscar("c1", "o2"))?.taxaExito).toBe(0.1);
    expect(await repos.contratos.buscar("c1", "o9")).toBeNull();
    expect(await repos.historico.obter("c1", "o1")).toEqual({ recursos: 8, exitos: 3 });
    expect(await repos.historico.obter("c1", "o2")).toEqual({ recursos: 0, exitos: 0 });
    expect(await repos.historico.reincidencias("c1", "o1", "1801")).toBe(2);
    expect(await repos.historico.reincidencias("c1", "o1", "1705")).toBe(0);
  });
});

describe("Clock fake", () => {
  test("A4: hoje/agora, avancarDias e definir", () => {
    const clock = criarClockFake("2026-11-08T10:00:00.000Z");
    expect(clock.agora()).toBe("2026-11-08T10:00:00.000Z");
    expect(clock.hoje()).toBe("2026-11-08");
    clock.avancarDias(30);
    expect(clock.hoje()).toBe("2026-12-08");
    clock.definir("2027-01-01T00:00:00.000Z");
    expect(clock.hoje()).toBe("2027-01-01");
    expect(criarClockFake().agora()).toBe(criarClockFake().agora());
    expect(() => clock.avancarDias(Number.NaN)).toThrow();
    expect(clock.hoje()).toBe("2027-01-01");
  });
});
