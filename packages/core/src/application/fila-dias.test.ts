import { describe, expect, test } from "bun:test";
import { criarClockFake } from "../adapters/fake/clock-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import { gerarDados } from "../synthetic/gerador";
import { conciliarLote, montarFilaRecurso } from "./index";

const dados = gerarDados(42);

async function ambiente() {
  const repos = criarRepositoriosFake({ contratos: dados.contratos });
  for (const lote of dados.lotes) {
    await repos.lotes.salvar(lote);
    const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
    await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem?.itens ?? [] });
  }
  const ultimo = dados.lotes
    .map((l) => l.dataEnvio)
    .sort()
    .at(-1) as string;
  const clock = criarClockFake(`${ultimo}T12:00:00.000Z`);
  clock.avancarDias(10);
  return { repos, clock };
}

const dia = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

describe("diasRestantes na fila", () => {
  test("A1: prazo do contrato menos dias desde o envio; expirados negativos", async () => {
    const { repos, clock } = await ambiente();
    const r = await montarFilaRecurso({ repos, clock });
    if (r._tag !== "ok") throw new Error("esperava ok");
    expect(r.valor.ativa.length).toBeGreaterThan(0);

    const esperado = (loteId: string) => {
      const lote = dados.lotes.find((l) => l.id === loteId);
      const contrato = dados.contratos.find((c) => c.operadoraId === lote?.operadoraId);
      return (contrato?.prazoRecursoDias ?? 0) - (dia(clock.hoje()) - dia(lote?.dataEnvio ?? ""));
    };
    for (const item of r.valor.ativa) {
      expect(item.diasRestantes).toBe(esperado(item.loteId));
      expect(item.diasRestantes).toBeGreaterThanOrEqual(0);
    }

    clock.avancarDias(200);
    const depois = await montarFilaRecurso({ repos, clock });
    if (depois._tag !== "ok") throw new Error("esperava ok");
    expect(depois.valor.ativa).toEqual([]);
    for (const item of depois.valor.expirados) {
      expect(item.diasRestantes).toBe(esperado(item.loteId));
      expect(item.diasRestantes).toBeLessThan(0);
    }
  });
});
