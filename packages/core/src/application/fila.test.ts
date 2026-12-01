import { describe, expect, test } from "bun:test";
import { criarClockFake } from "../adapters/fake/clock-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import type { Recurso } from "../contracts";
import { gerarDados } from "../synthetic/gerador";
import { conciliarLote, montarFilaRecurso } from "./index";

const dados = gerarDados(42);

async function ambiente(semente: Parameters<typeof criarRepositoriosFake>[0] = {}) {
  const repos = criarRepositoriosFake({ contratos: dados.contratos, ...semente });
  for (const lote of dados.lotes) {
    await repos.lotes.salvar(lote);
    const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
    const r = await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem?.itens ?? [] });
    if (r._tag !== "ok") throw new Error("conciliar falhou");
  }
  // hoje = 10 dias depois do envio mais tardio: todos os prazos de recurso (>=30) seguem abertos
  const ultimo = dados.lotes
    .map((l) => l.dataEnvio)
    .sort()
    .at(-1) as string;
  const clock = criarClockFake(`${ultimo}T12:00:00.000Z`);
  clock.avancarDias(10);
  return { repos, clock };
}

const fila = async (env: Awaited<ReturnType<typeof ambiente>>) => {
  const r = await montarFilaRecurso({ repos: env.repos, clock: env.clock });
  if (r._tag !== "ok") throw new Error(`esperava ok: ${JSON.stringify(r.erro)}`);
  return r.valor;
};

const totalGlosas = dados.gabarito.conciliacao.filter(
  (g) => g.categoria === "pago_parcial" || g.categoria === "glosado_integral",
).length;

describe("montarFilaRecurso", () => {
  test("A2: 2+ operadoras, todas as glosas, ordenada e reproduzível", async () => {
    const env = await ambiente();
    const a = await fila(env);
    expect(a.ativa.length + a.expirados.length).toBe(totalGlosas);
    expect(new Set(a.ativa.map((i) => i.operadoraId)).size).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < a.ativa.length; i++) {
      expect((a.ativa[i - 1]?.score ?? 0) >= (a.ativa[i]?.score ?? 0)).toBe(true);
    }
    expect(await fila(env)).toEqual(a);
  });

  test("cada item traz o motivo da glosa da tabela do domínio", async () => {
    const a = await fila(await ambiente());
    const item = a.ativa.find((i) => i.codigoGlosa === "1801");
    expect(item?.motivoGlosa).toBe("Autorização prévia não localizada");
    for (const i of [...a.ativa, ...a.expirados]) expect(i.motivoGlosa).toBeString();
  });

  test("A3: passado o prazo, os itens expiram", async () => {
    const env = await ambiente();
    const antes = await fila(env);
    env.clock.avancarDias(200);
    const depois = await fila(env);
    expect(depois.ativa.length).toBe(0);
    expect(depois.expirados.length).toBe(antes.ativa.length + antes.expirados.length);
  });

  test("A4: recurso respondido muda histórico, reincidência e tira a glosa da fila", async () => {
    const env = await ambiente();
    const antes = await fila(env);
    const alvo = antes.ativa[0];
    if (!alvo) throw new Error("fila vazia");
    const mesmoOp = antes.ativa.filter(
      (i) => i.operadoraId === alvo.operadoraId && i.itemId !== alvo.itemId,
    );
    const outroCodigo = mesmoOp.find((i) => i.codigoGlosa !== alvo.codigoGlosa);
    const mesmoCodigo = mesmoOp.find((i) => i.codigoGlosa === alvo.codigoGlosa);
    if (!outroCodigo || !mesmoCodigo) throw new Error("dados sem os casos necessários");

    const recurso: Recurso = {
      id: "r1",
      itemId: alvo.itemId,
      status: "respondido",
      carta: "c",
      xml: "<x/>",
      afirmacoes: [],
      resultado: "pago",
      valorPago: 100,
    };
    await env.repos.recursos.salvar(recurso);
    const depois = await fila(env);

    expect(depois.ativa.some((i) => i.itemId === alvo.itemId)).toBe(false);
    const nova = (id: string) => depois.ativa.find((i) => i.itemId === id)?.chance ?? 0;
    const velha = (id: string) => antes.ativa.find((i) => i.itemId === id)?.chance ?? 0;
    expect(nova(outroCodigo.itemId) / velha(outroCodigo.itemId)).toBeCloseTo(4 / 3, 9);
    expect(nova(mesmoCodigo.itemId) / velha(mesmoCodigo.itemId)).toBeCloseTo((4 / 3) * 0.8, 9);
  });

  test("A5: semente de histórico e reincidência altera a chance", async () => {
    const base = await fila(await ambiente());
    const alvo = base.ativa[0];
    if (!alvo) throw new Error("fila vazia");
    const env = await ambiente({
      historico: [
        { clinicaId: "clinica-sint", operadoraId: alvo.operadoraId, recursos: 8, exitos: 3 },
      ],
      reincidencias: [
        {
          clinicaId: "clinica-sint",
          operadoraId: alvo.operadoraId,
          codigoGlosa: alvo.codigoGlosa,
          quantidade: 1,
        },
      ],
    });
    const com = (await fila(env)).ativa.find((i) => i.itemId === alvo.itemId);
    // histórico 4/10=0,4 contra 0,5 sem dados; reincidência 1 => ×0,8
    expect((com?.chance ?? 0) / alvo.chance).toBeCloseTo((0.4 / 0.5) * 0.8, 9);
  });

  test("A6: contrato ausente é erro", async () => {
    const repos = criarRepositoriosFake();
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    await repos.lotes.salvar(lote);
    await repos.glosas.salvar(lote.id, [
      { itemId: "i", guiaNumero: "g", codigoGlosa: "1801", valorGlosado: 100 },
    ]);
    const r = await montarFilaRecurso({
      repos,
      clock: criarClockFake(`${lote.dataEnvio}T00:00:00.000Z`),
    });
    expect(r._tag === "erro" && r.erro.tipo).toBe("contrato_nao_encontrado");
  });

  test("rascunho mantém a glosa na fila; aprovada ou enviada, ela sai", async () => {
    // Abrir a revisão gera o rascunho: a glosa precisa continuar na fila para a faturista
    // voltar a ela (recarregar a página, abrir o link de novo). Só o envio a tira.
    const env = await ambiente();
    const [a, b, c] = (await fila(env)).ativa;
    if (!a || !b || !c) throw new Error("dados insuficientes");
    const base = { carta: "c", xml: "<x/>", afirmacoes: [] };
    await env.repos.recursos.salvar({ ...base, id: "ra", itemId: a.itemId, status: "rascunho" });
    await env.repos.recursos.salvar({ ...base, id: "rb", itemId: b.itemId, status: "aprovado" });
    await env.repos.recursos.salvar({ ...base, id: "rc", itemId: c.itemId, status: "enviado" });
    const ids = (await fila(env)).ativa.map((i) => i.itemId);
    expect(ids).toContain(a.itemId);
    expect(ids).not.toContain(b.itemId);
    expect(ids).not.toContain(c.itemId);
  });

  test("recurso negado conta no histórico sem êxito; aprovado tira a glosa da fila", async () => {
    const env = await ambiente();
    const antes = await fila(env);
    const alvo = antes.ativa[0];
    const rascunho = antes.ativa.find((i) => i.itemId !== alvo?.itemId);
    const outro = antes.ativa.find(
      (i) =>
        i.operadoraId === alvo?.operadoraId &&
        i.codigoGlosa !== alvo?.codigoGlosa &&
        i.itemId !== rascunho?.itemId,
    );
    if (!alvo || !rascunho || !outro) throw new Error("dados insuficientes");
    const base = { carta: "c", xml: "<x/>", afirmacoes: [] };
    await env.repos.recursos.salvar({
      ...base,
      id: "rn",
      itemId: alvo.itemId,
      status: "respondido",
      resultado: "negado",
      valorPago: 0,
    });
    await env.repos.recursos.salvar({
      ...base,
      id: "rr",
      itemId: rascunho.itemId,
      status: "aprovado",
    });
    const depois = await fila(env);
    expect(depois.ativa.some((i) => i.itemId === rascunho.itemId)).toBe(false);
    // 1 recurso, 0 êxitos => (0+1)/(1+2) = 1/3 contra 1/2
    const nova = depois.ativa.find((i) => i.itemId === outro.itemId)?.chance;
    expect(nova).toBeDefined();
    expect((nova ?? 0) / outro.chance).toBeCloseTo(2 / 3, 9);
  });
});
