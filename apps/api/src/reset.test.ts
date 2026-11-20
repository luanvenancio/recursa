import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

type Fila = { ativa: { itemId: string }[]; expirados: { itemId: string }[] };

const json = (app: ReturnType<typeof criarApp>, caminho: string, metodo = "GET", corpo?: unknown) =>
  app.request(caminho, {
    method: metodo,
    ...(corpo === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }),
  });

const percorrerDemo = async (app: ReturnType<typeof criarApp>) => {
  const fila = (await (await json(app, "/fila")).json()) as Fila;
  const itemId = fila.ativa[0]?.itemId as string;
  const rec = (await (await json(app, "/recursos", "POST", { itemId })).json()) as { id: string };
  await json(app, `/recursos/${rec.id}/aprovar`, "POST");
  const env = await json(app, `/recursos/${rec.id}/enviar`, "POST");
  expect(env.status).toBe(200);
  return itemId;
};

describe("POST /demo/reset", () => {
  test("A1: devolve a demo ao estado inicial (fila, recursos e pagamentos)", async () => {
    const app = criarApp(await criarDepsDemo(42), { reiniciar: () => criarDepsDemo(42) });
    const filaInicial = (await (await json(app, "/fila")).json()) as Fila;

    const itemId = await percorrerDemo(app);
    const filaDepois = (await (await json(app, "/fila")).json()) as Fila;
    expect(filaDepois.ativa.some((i) => i.itemId === itemId)).toBe(false);
    const pagos = (await (await json(app, "/pagamentos")).json()) as { pagamentos: unknown[] };
    expect(pagos.pagamentos.length).toBe(1);

    const r = await json(app, "/demo/reset", "POST");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: "ok" });

    expect(await (await json(app, "/fila")).json()).toEqual(filaInicial);
    const recursos = (await (await json(app, "/recursos")).json()) as { recursos: unknown[] };
    expect(recursos.recursos).toEqual([]);
    const pagamentos = (await (await json(app, "/pagamentos")).json()) as {
      pagamentos: unknown[];
    };
    expect(pagamentos.pagamentos).toEqual([]);
  }, 60_000);

  test("A2: depois do reset a demo pode ser percorrida de novo, com o mesmo resultado", async () => {
    const app = criarApp(await criarDepsDemo(42), { reiniciar: () => criarDepsDemo(42) });
    const primeiro = await percorrerDemo(app);
    const antes = await (await json(app, "/pagamentos")).json();
    await json(app, "/demo/reset", "POST");
    const segundo = await percorrerDemo(app);
    expect(segundo).toBe(primeiro);
    expect(await (await json(app, "/pagamentos")).json()).toEqual(antes);
  }, 60_000);

  test("A3: sem a opção reiniciar a rota não existe (404)", async () => {
    const app = criarApp(await criarDepsDemo(42));
    expect((await json(app, "/demo/reset", "POST")).status).toBe(404);
  }, 60_000);

  test("A4: lotes enviados antes do reset somem; o exemplo pode ser enviado de novo", async () => {
    const app = criarApp(await criarDepsDemo(42), { reiniciar: () => criarDepsDemo(42) });
    const { exemplos } = (await (await json(app, "/demo/lotes")).json()) as {
      exemplos: { xml: string; demonstrativo: unknown[] }[];
    };
    const valido = exemplos[0] as { xml: string; demonstrativo: unknown[] };
    const enviar = () =>
      json(app, "/lotes", "POST", { xml: valido.xml, demonstrativo: valido.demonstrativo });
    expect((await enviar()).status).toBe(201);
    expect((await enviar()).status).toBe(409);
    await json(app, "/demo/reset", "POST");
    expect((await enviar()).status).toBe(201);
  }, 60_000);
});
