import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

const post = (app: ReturnType<typeof criarApp>, caminho: string, corpo?: unknown) =>
  app.request(caminho, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

describe("GET /pagamentos", () => {
  test("A2: após gerar → aprovar → enviar traz item, operadora e resultado e preserva os campos antigos", async () => {
    const app = criarApp(await criarDepsDemo(42));
    expect(
      ((await (await app.request("/pagamentos")).json()) as { pagamentos: unknown[] }).pagamentos,
    ).toEqual([]);

    const { ativa } = (await (await app.request("/fila")).json()) as {
      ativa: { itemId: string; operadoraId: string }[];
    };
    const alvo = ativa[0];
    if (!alvo) throw new Error("fila vazia");
    const rec = (await (await post(app, "/recursos", { itemId: alvo.itemId })).json()) as {
      id: string;
    };
    await post(app, `/recursos/${rec.id}/aprovar`);
    const env = (await (await post(app, `/recursos/${rec.id}/enviar`)).json()) as {
      registro: { valorPago: number; taxaExito: number; taxaRegistrada: number };
    };

    const { pagamentos } = (await (await app.request("/pagamentos")).json()) as {
      pagamentos: Record<string, unknown>[];
    };
    expect(pagamentos.length).toBe(1);
    expect(pagamentos[0]).toMatchObject({
      recursoId: rec.id,
      itemId: alvo.itemId,
      operadoraId: alvo.operadoraId,
      valorPago: env.registro.valorPago,
      taxaExito: env.registro.taxaExito,
      taxaRegistrada: env.registro.taxaRegistrada,
      resultado: env.registro.valorPago > 0 ? "pago" : "negado",
    });
  });
});
