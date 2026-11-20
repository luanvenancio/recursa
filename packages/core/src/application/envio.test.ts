import { describe, expect, test } from "bun:test";
import { criarClockFake } from "../adapters/fake/clock-fake";
import { criarLlmFake } from "../adapters/fake/llm/llm-fake";
import { criarOperadoraFake } from "../adapters/fake/operadora/operadora-fake";
import { criarPaymentFake } from "../adapters/fake/payment-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import type { OperadoraPort, PaymentPort } from "../ports";
import { gerarDados } from "../synthetic/gerador";
import { aprovarRecurso, conciliarLote, enviarRecurso, gerarRecurso } from "./index";

const dados = gerarDados(42);

// Relógio no dia do primeiro envio: todo item ainda está dentro do prazo de recurso.
const clock = criarClockFake(`${dados.lotes.map((l) => l.dataEnvio).sort()[0]}T12:00:00.000Z`);

async function ambiente() {
  const repos = criarRepositoriosFake({ contratos: dados.contratos });
  const itens: string[] = [];
  for (const lote of dados.lotes) {
    await repos.lotes.salvar(lote);
    const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
    const c = await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem?.itens ?? [] });
    if (c._tag !== "ok") throw new Error("conciliar falhou");
    itens.push(...c.valor.glosas.slice(0, 6).map((g) => g.itemId));
  }
  return { repos, itens };
}

async function criarRascunho(repos: Awaited<ReturnType<typeof ambiente>>["repos"], itemId: string) {
  const r = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
  if (r._tag !== "ok") throw new Error(`gerar falhou: ${JSON.stringify(r.erro)}`);
  return r.valor;
}

describe("aprovarRecurso com a justificativa editada", () => {
  test("o texto aprovado vira a carta, as afirmações e o XML gravados", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    const sugerida = rec.justificativa ?? [];
    expect(sugerida.length).toBeGreaterThan(0);
    const editada = [
      { tipo: "texto" as const, texto: "Texto da faturista, em 3 dias: " },
      ...sugerida.filter((s) => s.tipo === "ref").slice(0, 1),
      { tipo: "texto" as const, texto: "." },
    ];
    const ap = await aprovarRecurso({ repos }, { recursoId: rec.id, justificativa: editada });
    if (ap._tag !== "ok") throw new Error(JSON.stringify(ap.erro));
    const gravado = await repos.recursos.buscar(rec.id);
    expect(gravado).toEqual(ap.valor);
    expect(gravado?.status).toBe("aprovado");
    expect(gravado?.justificativa).toEqual(editada);
    expect(gravado?.carta.startsWith("Texto da faturista, em 3 dias: ")).toBe(true);
    expect(gravado?.xml).toContain("<justificativa>Texto da faturista, em 3 dias: ");
    expect(gravado?.numerosSemFonte).toEqual(["3"]);
    expect(gravado?.afirmacoes.length).toBe(1);
    expect(gravado?.afirmacoes[0]?.fontes.length).toBe(1);
  });

  test("texto inválido não aprova e deixa o rascunho como estava", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    const longo = [{ tipo: "texto" as const, texto: "x".repeat(600) }];
    const a = await aprovarRecurso({ repos }, { recursoId: rec.id, justificativa: longo });
    expect(a._tag === "erro" && a.erro.tipo).toBe("justificativa_invalida");
    const inventada = [{ tipo: "ref" as const, fonteId: "fato:inventado", texto: "x" }];
    const b = await aprovarRecurso({ repos }, { recursoId: rec.id, justificativa: inventada });
    expect(
      b._tag === "erro" && b.erro.tipo === "justificativa_invalida" && b.erro.problema,
    ).toEqual({
      motivo: "fonte_inexistente",
      fonteId: "fato:inventado",
    });
    expect(await repos.recursos.buscar(rec.id)).toEqual(rec);
  });

  test("sem justificativa na chamada, aprova o rascunho como está", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    const ap = await aprovarRecurso({ repos }, { recursoId: rec.id });
    expect(ap._tag === "ok" && ap.valor.carta).toBe(rec.carta);
  });
});

describe("aprovarRecurso", () => {
  test("A1: rascunho vira aprovado; repetir ou inexistente é erro", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    const ap = await aprovarRecurso({ repos }, { recursoId: rec.id });
    expect(ap._tag === "ok" && ap.valor.status).toBe("aprovado");
    expect((await repos.recursos.buscar(rec.id))?.status).toBe("aprovado");

    const de = await aprovarRecurso({ repos }, { recursoId: rec.id });
    expect(de._tag === "erro" && de.erro.tipo).toBe("estado_invalido");
    const zz = await aprovarRecurso({ repos }, { recursoId: "zz" });
    expect(zz._tag === "erro" && zz.erro.tipo).toBe("recurso_nao_encontrado");
  });
});

describe("enviarRecurso", () => {
  test("A2: recurso não aprovado não é enviado (critério 6)", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    let chamadas = 0;
    const operadora: OperadoraPort = {
      decidirRecurso: async () => {
        chamadas++;
        return { resultado: "pago", valorPago: 1 };
      },
    };
    const payment: PaymentPort = {
      registrarTaxaExito: async () => {
        chamadas++;
        throw new Error("não deveria chamar");
      },
    };
    const r = await enviarRecurso({ repos, clock, operadora, payment }, { recursoId: rec.id });
    expect(r._tag === "erro" && r.erro.tipo).toBe("estado_invalido");
    expect(chamadas).toBe(0);
    expect(await repos.pagamentos.listar()).toEqual([]);
    expect((await repos.recursos.buscar(rec.id))?.status).toBe("rascunho");
  });

  test("A3/A4/A6: taxa = valorPago × taxa do contrato da operadora; negado registra 0", async () => {
    const { repos, itens } = await ambiente();
    const operadora = criarOperadoraFake({ seed: 5 });
    const payment = criarPaymentFake();
    const taxasVistas = new Set<number>();
    let pagos = 0;
    let negados = 0;

    for (const itemId of itens) {
      const rec = await criarRascunho(repos, itemId);
      await aprovarRecurso({ repos }, { recursoId: rec.id });
      const antes = (await repos.pagamentos.listar()).length;
      const r = await enviarRecurso({ repos, clock, operadora, payment }, { recursoId: rec.id });
      if (r._tag !== "ok") throw new Error(`enviar falhou: ${JSON.stringify(r.erro)}`);

      const lote = dados.lotes.find((l) =>
        l.guias.some((g) => g.itens.some((i) => i.id === itemId)),
      );
      const contrato = dados.contratos.find((c) => c.operadoraId === lote?.operadoraId);
      const { recurso, registro } = r.valor;
      expect(recurso.status).toBe("respondido");
      expect(recurso.resultado).toBe(registro.valorPago > 0 ? "pago" : "negado");
      expect(recurso.valorPago).toBe(registro.valorPago);
      expect(registro.taxaExito).toBe(contrato?.taxaExito as number);
      expect(registro.taxaRegistrada).toBe(
        Math.round(registro.valorPago * (contrato?.taxaExito ?? 0)),
      );
      expect((await repos.recursos.buscar(rec.id))?.status).toBe("respondido");
      expect((await repos.pagamentos.listar()).length).toBe(antes + 1);

      taxasVistas.add(registro.taxaExito);
      if (recurso.resultado === "pago") {
        pagos++;
        expect(registro.taxaRegistrada).toBeGreaterThan(0);
      } else {
        negados++;
        expect(registro.taxaRegistrada).toBe(0);
        expect(registro.valorPago).toBe(0);
      }
    }
    expect(pagos).toBeGreaterThan(0);
    expect(negados).toBeGreaterThan(0);
    expect(taxasVistas.size).toBeGreaterThanOrEqual(2);
  });

  test("A5: falha da operadora não grava nada e mantém aprovado", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    await aprovarRecurso({ repos }, { recursoId: rec.id });
    const operadora: OperadoraPort = {
      decidirRecurso: async () => {
        throw new Error("operadora fora do ar");
      },
    };
    const r = await enviarRecurso(
      { repos, clock, operadora, payment: criarPaymentFake() },
      { recursoId: rec.id },
    );
    expect(r._tag === "erro" && r.erro.tipo).toBe("falha_port");
    expect((await repos.recursos.buscar(rec.id))?.status).toBe("aprovado");
    expect(await repos.pagamentos.listar()).toEqual([]);
  });

  test("A6: segundo envio do mesmo recurso não duplica o pagamento", async () => {
    const { repos, itens } = await ambiente();
    const rec = await criarRascunho(repos, itens[0] as string);
    await aprovarRecurso({ repos }, { recursoId: rec.id });
    const deps = {
      repos,
      clock,
      operadora: criarOperadoraFake({ seed: 5 }),
      payment: criarPaymentFake(),
    };
    await enviarRecurso(deps, { recursoId: rec.id });
    const de = await enviarRecurso(deps, { recursoId: rec.id });
    expect(de._tag === "erro" && de.erro.tipo).toBe("estado_invalido");
    expect((await repos.pagamentos.listar()).length).toBe(1);
  });

  test("A3: valor pago fixo de R$ 100,00 rende exatamente taxa% em centavos", async () => {
    const { repos, itens } = await ambiente();
    const operadora: OperadoraPort = {
      decidirRecurso: async () => ({ resultado: "pago", valorPago: 10000 }),
    };
    for (const itemId of itens.slice(0, 8)) {
      const rec = await criarRascunho(repos, itemId);
      await aprovarRecurso({ repos }, { recursoId: rec.id });
      const r = await enviarRecurso(
        { repos, clock, operadora, payment: criarPaymentFake() },
        { recursoId: rec.id },
      );
      if (r._tag !== "ok") throw new Error("enviar falhou");
      // taxas do gerador têm 2 casas (ex.: 0,15): R$ 100,00 × 15% = 1500 centavos
      expect(r.valor.registro.taxaRegistrada).toBe(
        Math.round(r.valor.registro.taxaExito * 100) * 100,
      );
      expect([
        1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400,
        2500,
      ]).toContain(r.valor.registro.taxaRegistrada);
    }
  });
});
