/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { type FetchFn, criarCliente } from "./api";

describe("cliente.reiniciarDemo", () => {
  test("A1: faz POST /api/demo/reset e devolve o status", async () => {
    const chamadas: string[] = [];
    const fetchFake: FetchFn = async (url, init) => {
      chamadas.push(`${init?.method} ${url}`);
      return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
    };
    const r = await criarCliente(fetchFake).reiniciarDemo();
    expect(chamadas).toEqual(["POST /api/demo/reset"]);
    expect(r).toEqual({ ok: true, status: 200, dados: { status: "ok" } });
  });

  test("A2: 404 (API sem a rota de demo) vira erro, não exceção", async () => {
    const fetchFake: FetchFn = async () =>
      new Response(JSON.stringify({ erro: { tipo: "nao_encontrado" } }), { status: 404 });
    const r = await criarCliente(fetchFake).reiniciarDemo();
    expect(r.ok).toBe(false);
  });
});
