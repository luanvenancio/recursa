import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

type Fila = { ativa: { itemId: string; operadoraId: string }[] };
type Checagens = {
  recursoId: string;
  todasOk: boolean;
  checagens: { id: string; ok: boolean; detalhe: string; comoCorrigir?: string }[];
};

const post = (app: ReturnType<typeof criarApp>, caminho: string, corpo?: unknown) =>
  app.request(caminho, {
    method: "POST",
    ...(corpo === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }),
  });

async function recursoAprovado(app: ReturnType<typeof criarApp>) {
  const fila = (await (await app.request("/fila")).json()) as Fila;
  const itemId = fila.ativa[0]?.itemId as string;
  const rec = (await (await post(app, "/recursos", { itemId })).json()) as { id: string };
  expect((await post(app, `/recursos/${rec.id}/aprovar`)).status).toBe(200);
  return rec.id;
}

describe("GET /recursos/:id/checagens", () => {
  test("recurso da demo passa em todas as checagens e pode ser enviado", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const id = await recursoAprovado(app);

    const r = await app.request(`/recursos/${id}/checagens`);
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as Checagens;
    expect(corpo.recursoId).toBe(id);
    expect(corpo.todasOk).toBe(true);
    expect(corpo.checagens.map((c) => c.id)).toEqual(["prazo", "valor", "justificativa", "chaves"]);
    expect(corpo.checagens.every((c) => c.detalhe.length > 0)).toBe(true);

    expect((await post(app, `/recursos/${id}/enviar`)).status).toBe(200);
  }, 60_000);

  test("recurso inexistente responde 404", async () => {
    const app = criarApp(await criarDepsDemo(42));
    expect((await app.request("/recursos/nao-existe/checagens")).status).toBe(404);
  }, 60_000);
});

describe("POST /recursos/:id/enviar com checagem reprovada", () => {
  test("prazo vencido responde 422 com a falha e não registra pagamento", async () => {
    const deps = await criarDepsDemo(42);
    const app = criarApp(deps);
    const id = await recursoAprovado(app);
    // O relógio da demo é controlável: avançar um ano vence qualquer prazo de recurso.
    (deps.clock as typeof deps.clock & { avancarDias(dias: number): void }).avancarDias(365);

    const checagens = (await (await app.request(`/recursos/${id}/checagens`)).json()) as Checagens;
    expect(checagens.todasOk).toBe(false);
    const prazo = checagens.checagens.find((c) => c.id === "prazo");
    expect(prazo?.ok).toBe(false);
    expect(prazo?.comoCorrigir).toBeDefined();

    const r = await post(app, `/recursos/${id}/enviar`);
    expect(r.status).toBe(422);
    const corpo = (await r.json()) as { erro: { tipo: string; falhas: { id: string }[] } };
    expect(corpo.erro.tipo).toBe("checagem_reprovada");
    expect(corpo.erro.falhas.map((f) => f.id)).toEqual(["prazo"]);
    const pagos = (await (await app.request("/pagamentos")).json()) as { pagamentos: unknown[] };
    expect(pagos.pagamentos).toEqual([]);
  }, 60_000);
});
