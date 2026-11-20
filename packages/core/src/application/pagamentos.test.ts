import { describe, expect, test } from "bun:test";
import { criarClockFake } from "../adapters/fake/clock-fake";
import { criarLlmFake } from "../adapters/fake/llm/llm-fake";
import { criarOperadoraFake } from "../adapters/fake/operadora/operadora-fake";
import { criarPaymentFake } from "../adapters/fake/payment-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import { gerarDados } from "../synthetic/gerador";
import {
  aprovarRecurso,
  conciliarLote,
  enviarRecurso,
  gerarRecurso,
  listarPagamentos,
} from "./index";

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
    itens.push(...c.valor.glosas.slice(0, 4).map((g) => g.itemId));
  }
  return { repos, itens };
}

describe("listarPagamentos", () => {
  test("A1: vazio sem envios", async () => {
    const { repos } = await ambiente();
    const r = await listarPagamentos({ repos });
    expect(r._tag === "ok" && r.valor).toEqual([]);
  });

  test("A1: enriquece cada registro com item, operadora e resultado, na ordem dos envios", async () => {
    const { repos, itens } = await ambiente();
    const deps = {
      repos,
      clock,
      llm: criarLlmFake(),
      operadora: criarOperadoraFake({ seed: 5 }),
      payment: criarPaymentFake(),
    };
    const enviados: string[] = [];
    for (const itemId of itens) {
      const rec = await gerarRecurso(deps, { itemId });
      if (rec._tag !== "ok") throw new Error("gerar falhou");
      await aprovarRecurso(deps, { recursoId: rec.valor.id });
      const env = await enviarRecurso(deps, { recursoId: rec.valor.id });
      if (env._tag !== "ok") throw new Error("enviar falhou");
      enviados.push(itemId);
    }

    const r = await listarPagamentos({ repos });
    if (r._tag !== "ok") throw new Error("esperava ok");
    expect(r.valor.map((p) => p.itemId)).toEqual(enviados);

    const operadoras = new Set<string>();
    for (const p of r.valor) {
      const lote = dados.lotes.find((l) =>
        l.guias.some((g) => g.itens.some((i) => i.id === p.itemId)),
      );
      const contrato = dados.contratos.find((c) => c.operadoraId === lote?.operadoraId);
      expect(p.operadoraId).toBe(lote?.operadoraId as string);
      expect(p.taxaExito).toBe(contrato?.taxaExito as number);
      expect(p.taxaRegistrada).toBe(Math.round(p.valorPago * (contrato?.taxaExito ?? 0)));
      expect(p.resultado).toBe(p.valorPago > 0 ? "pago" : "negado");
      operadoras.add(p.operadoraId ?? "");
    }
    expect(operadoras.size).toBeGreaterThanOrEqual(2);
    expect(r.valor.some((p) => p.resultado === "pago")).toBe(true);
    expect(r.valor.some((p) => p.resultado === "negado")).toBe(true);
  });
});
