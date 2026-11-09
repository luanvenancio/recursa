/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { type FetchFn, criarCliente } from "./api";

const com =
  (status: number, corpo: string): FetchFn =>
  async () =>
    new Response(corpo, { status });

describe("corpo ilegível", () => {
  test("5xx sem JSON (proxy com a API fora do ar) vira erro de rede", async () => {
    for (const status of [500, 502, 503, 504]) {
      const r = await criarCliente(com(status, "")).fila();
      expect(!r.ok && r.erro.tipo).toBe("rede");
      expect(!r.ok && r.status).toBe(status);
    }
  });

  test("200 ou 4xx sem JSON continuam sendo resposta inválida", async () => {
    for (const status of [200, 404]) {
      const r = await criarCliente(com(status, "<html>")).fila();
      expect(!r.ok && r.erro.tipo).toBe("resposta_invalida");
    }
  });
});
