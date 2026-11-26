import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

type Exemplo = {
  id: string;
  nome: string;
  descricao: string;
  xml: string;
  demonstrativo: unknown[];
};
type Resposta = {
  aceito: boolean;
  xsd: { valid: boolean };
  violacoes: { regra: string }[];
};

const enviar = (app: ReturnType<typeof criarApp>, e: Exemplo) =>
  app.request("/lotes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ xml: e.xml, demonstrativo: e.demonstrativo }),
  });

const filaIds = async (app: ReturnType<typeof criarApp>) => {
  const f = (await (await app.request("/fila")).json()) as {
    ativa: { itemId: string }[];
    expirados: { itemId: string }[];
  };
  return [...f.ativa, ...f.expirados].map((i) => i.itemId);
};

describe("GET /operadoras", () => {
  test("devolve as operadoras com registro ANS, para o web identificar o XML", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const r = await app.request("/operadoras");
    expect(r.status).toBe(200);
    const { operadoras } = (await r.json()) as {
      operadoras: { id: string; nome: string; registroANS: string }[];
    };
    expect(operadoras.length).toBeGreaterThanOrEqual(2);
    for (const o of operadoras) expect(o.registroANS).toMatch(/^\d{6}$/);
  });
});

describe("GET /demo/lotes", () => {
  test("A1: devolve os 4 exemplos na ordem esperada", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const r = await app.request("/demo/lotes");
    expect(r.status).toBe(200);
    const { exemplos } = (await r.json()) as { exemplos: Exemplo[] };
    expect(exemplos.length).toBe(4);
    expect(new Set(exemplos.map((e) => e.id)).size).toBe(4);
    for (const e of exemplos) {
      expect(e.nome.length).toBeGreaterThan(0);
      expect(e.descricao.length).toBeGreaterThan(0);
      expect(e.xml).toContain("ENVIO_LOTE_GUIAS");
      expect(Array.isArray(e.demonstrativo)).toBe(true);
    }
  });

  test("A2/A3: em ordem, aceito -> XSD -> prazo -> campo; sem itens duplicados na fila", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const { exemplos } = (await (await app.request("/demo/lotes")).json()) as {
      exemplos: Exemplo[];
    };
    const antes = (await filaIds(app)).length;

    const [valido, schema, prazo, campo] = exemplos as [Exemplo, Exemplo, Exemplo, Exemplo];
    const r1 = await enviar(app, valido);
    expect(r1.status).toBe(201);
    expect(((await r1.json()) as Resposta).aceito).toBe(true);
    const depois = await filaIds(app);
    expect(depois.length).toBeGreaterThan(antes);
    expect(new Set(depois).size).toBe(depois.length);

    const r2 = await enviar(app, schema);
    expect(r2.status).toBe(422);
    expect(((await r2.json()) as Resposta).xsd.valid).toBe(false);

    const r3 = (await (await enviar(app, prazo)).json()) as Resposta;
    expect(r3.xsd.valid).toBe(true);
    expect(r3.violacoes.map((v) => v.regra)).toEqual(["prazo_envio"]);

    const r4 = (await (await enviar(app, campo)).json()) as Resposta;
    expect(r4.xsd.valid).toBe(true);
    expect(r4.violacoes.length).toBeGreaterThan(0);
    expect(r4.violacoes.every((v) => v.regra === "campo_obrigatorio")).toBe(true);

    expect((await filaIds(app)).length).toBe(depois.length);
  }, 60_000);
});
