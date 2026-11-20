import { describe, expect, test } from "bun:test";
import { criarArmazemMemoria } from "@recursa/core";
import { criarApp } from "./app";
import { criarLlm } from "./llm";
import { criarAppPorVisitante } from "./visitantes";
import { criarDepsDemo } from "./wiring";

const respostaGemini = (texto: string) =>
  new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: texto }] }, finishReason: "STOP" }],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

/** Primeira glosa da fila da demo, gerada pela API. */
async function gerarPrimeiro(llm: ReturnType<typeof criarLlm>["llm"]) {
  const app = criarApp(await criarDepsDemo(42, { llm }));
  const fila = (await (await app.request("/fila")).json()) as { ativa: Array<{ itemId: string }> };
  const itemId = fila.ativa[0]?.itemId;
  const r = await app.request("/recursos", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ itemId }),
  });
  return { status: r.status, corpo: (await r.json()) as { carta?: string } };
}

describe("LLM na API", () => {
  test("sem variáveis: modo cache, sem cache cai no template", async () => {
    const logs: string[] = [];
    const c = criarLlm({}, { armazem: criarArmazemMemoria(), log: (m) => logs.push(m) });
    expect(c.modo).toBe("cache");
    const { status, corpo } = await gerarPrimeiro(c.llm);
    expect(status).toBe(201);
    expect(corpo.carta).toStartWith("Prezados,");
    expect(logs.join()).toContain("usando o template");
  }, 60_000);

  test("LLM_PROVEDOR=template ignora chave e cache", () => {
    expect(criarLlm({ LLM_PROVEDOR: "template", GEMINI_API_KEY: "k" }).modo).toBe("template");
  });

  test("com chave: Gemini com saída inválida duas vezes cai no template; nada vai para o cache", async () => {
    const armazem = criarArmazemMemoria();
    let chamadas = 0;
    const c = criarLlm(
      { GEMINI_API_KEY: "k" },
      {
        armazem,
        log: () => {},
        fetch: (async () => {
          chamadas++;
          return respostaGemini('{"segmentos":[{"tipo":"ref","texto":"x","fonteId":"inventada"}]}');
        }) as unknown as typeof fetch,
      },
    );
    expect(c.modo).toBe("gemini");
    const { status, corpo } = await gerarPrimeiro(c.llm);
    expect(status).toBe(201);
    expect(corpo.carta).toStartWith("Prezados,");
    expect(chamadas).toBe(2);
    expect(Object.keys(armazem.conteudo())).toHaveLength(0);
  }, 60_000);

  test("/health informa o modo do LLM", async () => {
    const app = criarAppPorVisitante(async () => criarApp(await criarDepsDemo()), {
      saude: () => ({ llm: "cache" }),
    });
    expect(await (await app.request("/health")).json()).toEqual({ status: "ok", llm: "cache" });
  });
});
