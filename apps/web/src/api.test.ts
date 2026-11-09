/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { type FetchFn, criarCliente } from "./api";

type Chamada = { url: string; metodo: string; corpo: unknown };

function fakeFetch(respostas: { status: number; corpo: unknown }[]) {
  const chamadas: Chamada[] = [];
  const impl: FetchFn = async (url, init) => {
    chamadas.push({
      url: String(url),
      metodo: init?.method ?? "GET",
      corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const r = respostas.shift() ?? { status: 200, corpo: {} };
    const texto = typeof r.corpo === "string" ? r.corpo : JSON.stringify(r.corpo);
    return new Response(texto, { status: r.status });
  };
  return { chamadas, impl };
}

describe("cliente da API", () => {
  test("A1: URLs, métodos e corpos", async () => {
    const f = fakeFetch(Array.from({ length: 9 }, () => ({ status: 200, corpo: {} })));
    const c = criarCliente(f.impl);
    await c.saude();
    await c.fila();
    await c.recursos();
    await c.pagamentos();
    await c.exemplos();
    await c.gerarRecurso("item 1");
    await c.aprovarRecurso("rec/1");
    await c.enviarRecurso("rec/1");
    await c.enviarLote("<xml/>", [{ guiaNumero: "G", codigoProcedimento: "P", valorPago: 1 }]);
    expect(f.chamadas.map((x) => `${x.metodo} ${x.url}`)).toEqual([
      "GET /api/health",
      "GET /api/fila",
      "GET /api/recursos",
      "GET /api/pagamentos",
      "GET /api/demo/lotes",
      "POST /api/recursos",
      "POST /api/recursos/rec%2F1/aprovar",
      "POST /api/recursos/rec%2F1/enviar",
      "POST /api/lotes",
    ]);
    expect(f.chamadas[5]?.corpo).toEqual({ itemId: "item 1" });
    expect(f.chamadas[8]?.corpo).toEqual({
      xml: "<xml/>",
      demonstrativo: [{ guiaNumero: "G", codigoProcedimento: "P", valorPago: 1 }],
    });
  });

  test("A2: rejeição de lote é resultado; erro de API, rede e corpo ruim não lançam", async () => {
    const rejeicao = { aceito: false, xsd: { valid: false, erros: [] }, violacoes: [] };
    const f = fakeFetch([
      { status: 201, corpo: { ...rejeicao, aceito: true } },
      { status: 422, corpo: rejeicao },
      { status: 422, corpo: { erro: { tipo: "operadora_desconhecida", registroANS: "888888" } } },
      { status: 200, corpo: "<html>nao e json" },
    ]);
    const c = criarCliente(f.impl);
    const r1 = await c.enviarLote("x", []);
    expect(r1.ok && r1.dados.aceito).toBe(true);
    const r2 = await c.enviarLote("x", []);
    expect(r2.ok && r2.status === 422 && r2.dados.aceito === false).toBe(true);
    const r3 = await c.enviarLote("x", []);
    expect(!r3.ok && r3.erro.tipo).toBe("operadora_desconhecida");
    const r4 = await c.fila();
    expect(!r4.ok && r4.erro.tipo).toBe("resposta_invalida");

    const quebrado = criarCliente(async () => {
      throw new Error("offline");
    });
    const r5 = await quebrado.fila();
    expect(!r5.ok && r5.erro.tipo).toBe("rede");
    expect(!r5.ok && r5.status).toBe(0);
  });

  test("só 422 conta como rejeição de lote; base com barra final é normalizada", async () => {
    const f = fakeFetch([
      { status: 502, corpo: { aceito: true } },
      { status: 200, corpo: {} },
    ]);
    const c = criarCliente(f.impl, "/api/");
    const r = await c.enviarLote("x", []);
    expect(!r.ok && r.status).toBe(502);
    await c.saude();
    expect(f.chamadas[1]?.url).toBe("/api/health");
  });
});
