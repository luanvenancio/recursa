import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

type Fila = { ativa: { itemId: string; operadoraId: string }[] };
type Recurso = {
  fatos?: { tipo: string; id: string; descricao: string; dados?: Record<string, unknown> }[];
};

describe("fonte pública da cláusula de prazo", () => {
  test("o recurso gerado leva documento, página e link da regra de prazo, em cada operadora", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const fila = (await (await app.request("/fila")).json()) as Fila;
    const umPorOperadora = [...new Map(fila.ativa.map((i) => [i.operadoraId, i])).values()];
    expect(umPorOperadora.length).toBeGreaterThanOrEqual(2);

    for (const item of umPorOperadora) {
      const r = await app.request("/recursos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: item.itemId }),
      });
      expect(r.status).toBe(201);
      const recurso = (await r.json()) as Recurso;
      const prazo = recurso.fatos?.find((f) => f.id === `clausula:${item.operadoraId}-prazo`);
      expect(prazo?.descricao).toMatch(/\d+ dias/);
      expect(String(prazo?.dados?.fonteUrl)).toMatch(/^https:\/\//);
      expect(typeof prazo?.dados?.fontePagina).toBe("number");
      expect(String(prazo?.dados?.fonteDocumento).length).toBeGreaterThan(0);
      expect(String(prazo?.dados?.fonteTrecho).length).toBeGreaterThan(10);
    }
  }, 60_000);
});
