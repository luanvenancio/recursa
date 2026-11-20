import { describe, expect, test } from "bun:test";
import type { Contrato, Glosa, Guia, ItemFaturado, Lote } from "../../../contracts";
import { type FatoCitavel, montarFatos } from "../../../domain/fatos-recurso/montar-fatos";
import { recursoLlmSaidaSchema } from "../../../ports";
import { criarLlmFake } from "../../fake/llm/llm-fake";
import { comCache, comReserva, criarArmazemMemoria, jsonCanonico } from "./cache";
import { ErroRedacaoLlm, type TransporteLlm, criarLlmReal } from "./llm-gemini";
import { type PedidoLlm, VERSAO_PROMPT, converterSegmentos, montarPedido } from "./pedido";
import { criarTransporteGemini } from "./transporte-gemini";

const item: ItemFaturado = {
  id: "i1",
  guiaNumero: "G1",
  codigoProcedimento: "P1",
  valorFaturado: 10000,
};
const guia: Guia = { numero: "G1", itens: [item] };
const lote: Lote = {
  id: "l1",
  clinicaId: "c1",
  operadoraId: "o1",
  competencia: "2026-10",
  dataEnvio: "2026-12-05",
  guias: [guia],
};
const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 4000 };
const contrato: Contrato = {
  clinicaId: "c1",
  operadoraId: "o1",
  prazoEnvioDias: 30,
  prazoRecursoDias: 60,
  taxaExito: 0.2,
  camposObrigatorios: [],
  clausulas: [{ id: "geral", texto: "Prazo de recurso de 60 dias." }],
};
const fatos: FatoCitavel[] = (() => {
  const r = montarFatos({ lote, guia, item, glosa, contrato, violacoes: [] });
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor.fatos;
})();

const BOA = JSON.stringify({
  segmentos: [
    { tipo: "texto", texto: "Prezados, contestamos a glosa ", fonteId: "" },
    { tipo: "ref", texto: "1801", fonteId: "fato:glosa:i1" },
    { tipo: "texto", texto: " no valor de ", fonteId: "" },
    { tipo: "ref", texto: "R$ 40,00", fonteId: "fato:glosa:i1" },
    { tipo: "texto", texto: ", pois ", fonteId: "" },
    { tipo: "ref", texto: "Prazo de recurso de 60 dias", fonteId: "clausula:geral" },
    { tipo: "texto", texto: ". Pedimos a revisão e o pagamento.", fonteId: "" },
  ],
});
const INVENTADA = JSON.stringify({
  segmentos: [
    { tipo: "texto", texto: "Prezados, ", fonteId: "" },
    { tipo: "ref", texto: "autorização 123", fonteId: "fato:autorizacao:x" },
  ],
});

const roteiro = (respostas: string[]) => {
  const pedidos: PedidoLlm[] = [];
  const transporte: TransporteLlm = async (p) => {
    pedidos.push(p);
    const r = respostas.shift();
    if (r === undefined) throw new Error("sem resposta");
    return r;
  };
  return { transporte, pedidos };
};

describe("pedido ao LLM", () => {
  test("instruções fixas, fatos na mensagem, cada fonte com textos citáveis", () => {
    const p = montarPedido(glosa, fatos);
    expect(p.instrucoes).toBe(montarPedido({ ...glosa, codigoGlosa: "9999" }, []).instrucoes);
    expect(p.mensagem).toContain("fato:glosa:i1");
    expect(p.mensagem).toContain("R$ 40,00");
    expect(p.mensagem).toContain("autorização prévia");
    expect(VERSAO_PROMPT).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
  });

  test("correção leva o motivo e a resposta recusada", () => {
    const p = montarPedido(glosa, fatos, { erro: "fonte X não existe", anterior: "{...}" });
    expect(p.mensagem).toContain("fonte X não existe");
  });

  test("converte segmentos achatados e recusa referência sem fonte", () => {
    const ok = converterSegmentos(JSON.parse(BOA));
    expect(ok._tag).toBe("ok");
    expect(
      converterSegmentos({ segmentos: [{ tipo: "ref", texto: "x", fonteId: " " }] })._tag,
    ).toBe("erro");
    expect(converterSegmentos({ segmentos: [] })._tag).toBe("erro");
    expect(converterSegmentos(null)._tag).toBe("erro");
    expect(converterSegmentos({ segmentos: [{ tipo: "outro", texto: "x" }] })._tag).toBe("erro");
  });
});

describe("LlmPort real (transporte falso, sem rede)", () => {
  test("resposta válida vira saída do contrato, com carta e XML do domínio", async () => {
    const { transporte, pedidos } = roteiro([BOA]);
    const saida = await criarLlmReal({ transporte }).redigirRecurso({ glosa, fatos });
    expect(recursoLlmSaidaSchema.safeParse(saida).success).toBe(true);
    const s = recursoLlmSaidaSchema.parse(saida);
    expect(s.carta).toContain("R$ 40,00");
    expect(s.xml).toContain('<fonte tipo="clausula" id="clausula:geral"/>');
    expect(pedidos).toHaveLength(1);
  });

  test("fonte inventada é recusada e corrigida na segunda tentativa", async () => {
    const { transporte, pedidos } = roteiro([INVENTADA, BOA]);
    const relatos: unknown[] = [];
    await criarLlmReal({ transporte, aoRedigir: (r) => relatos.push(r) }).redigirRecurso({
      glosa,
      fatos,
    });
    expect(pedidos).toHaveLength(2);
    expect(pedidos[1]?.mensagem).toContain('o fonteId "fato:autorizacao:x" não existe');
    expect(relatos).toEqual([{ tentativas: 2, recusas: [expect.stringContaining("não existe")] }]);
  });

  test("texto de referência que não sai do fato é recusado", async () => {
    const errada = BOA.replace('"R$ 40,00"', '"R$ 400,00"');
    const { transporte, pedidos } = roteiro([errada, BOA]);
    await criarLlmReal({ transporte }).redigirRecurso({ glosa, fatos });
    expect(pedidos[1]?.mensagem).toContain('"R$ 400,00" não sai da fonte');
  });

  test("duas recusas lançam ErroRedacaoLlm com os motivos", async () => {
    const { transporte } = roteiro(["não é json", INVENTADA]);
    const r = criarLlmReal({ transporte }).redigirRecurso({ glosa, fatos });
    await expect(r).rejects.toBeInstanceOf(ErroRedacaoLlm);
    await r.catch((e: ErroRedacaoLlm) => expect(e.recusas).toHaveLength(2));
  });
});

describe("transporte Gemini (fetch falso)", () => {
  const resposta = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "content-type": "application/json" },
    });

  test("monta a chamada generateContent e lê o texto", async () => {
    let url = "";
    let init: RequestInit | undefined;
    const usos: unknown[] = [];
    const t = criarTransporteGemini({
      apiKey: "chave-teste",
      modelo: "modelo-x",
      fetch: (async (u: string, i: RequestInit) => {
        url = u;
        init = i;
        return resposta({
          candidates: [
            { content: { parts: [{ text: '{"a":' }, { text: "1}" }] }, finishReason: "STOP" },
          ],
          usageMetadata: {
            promptTokenCount: 100,
            cachedContentTokenCount: 80,
            candidatesTokenCount: 20,
          },
        });
      }) as unknown as typeof fetch,
      aoUsar: (u) => usos.push(u),
    });
    expect(await t(montarPedido(glosa, fatos))).toBe('{"a":1}');
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/modelo-x:generateContent",
    );
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe("chave-teste");
    const corpo = JSON.parse(String(init?.body));
    expect(corpo.generationConfig.responseMimeType).toBe("application/json");
    expect(corpo.generationConfig.responseJsonSchema.required).toEqual(["segmentos"]);
    expect(corpo.generationConfig.thinkingConfig).toBeUndefined();
    expect(corpo.systemInstruction.parts[0].text).toContain("Regras obrigatórias");
    expect(usos).toEqual([
      { modelo: "modelo-x", entrada: 100, emCache: 80, saida: 20, pensamento: 0 },
    ]);
  });

  const falha = async (corpo: unknown, status = 200) => {
    const t = criarTransporteGemini({
      apiKey: "k",
      fetch: (async () => resposta(corpo, status)) as unknown as typeof fetch,
    });
    return t(montarPedido(glosa, fatos)).then(
      () => "sem erro",
      (e: Error) => e.message,
    );
  };

  test("erros da API viram mensagens claras", async () => {
    expect(
      await falha({ error: { message: "API key not valid", status: "INVALID_ARGUMENT" } }, 400),
    ).toContain("HTTP 400 INVALID_ARGUMENT");
    expect(await falha({ promptFeedback: { blockReason: "SAFETY" } })).toContain(
      "bloqueado (SAFETY)",
    );
    expect(
      await falha({
        candidates: [{ content: { parts: [{ text: "{" }] }, finishReason: "MAX_TOKENS" }],
      }),
    ).toContain("interrompida (MAX_TOKENS)");
    expect(await falha({ candidates: [] })).toContain("sem candidatos");
  });

  test("timeout vira erro", async () => {
    const t = criarTransporteGemini({
      apiKey: "k",
      timeoutMs: 10,
      fetch: ((_: string, i: RequestInit) =>
        new Promise((_r, rej) =>
          i.signal?.addEventListener("abort", () => rej(i.signal?.reason)),
        )) as unknown as typeof fetch,
    });
    await expect(t(montarPedido(glosa, fatos))).rejects.toThrow("sem resposta em 10 ms");
  });
});

describe("cache e reserva", () => {
  test("mesma entrada chama o LLM uma vez; outra versão do prompt não reaproveita", async () => {
    let chamadas = 0;
    const llm = { redigirRecurso: async () => ({ n: ++chamadas }) };
    const armazem = criarArmazemMemoria();
    const a = comCache(llm, armazem, { versao: "v1", modelo: "m" });
    expect(await a.redigirRecurso({ glosa, fatos })).toEqual({ n: 1 });
    expect(await a.redigirRecurso({ glosa, fatos: [...fatos] })).toEqual({ n: 1 });
    const b = comCache(llm, armazem, { versao: "v2", modelo: "m" });
    expect(await b.redigirRecurso({ glosa, fatos })).toEqual({ n: 2 });
    expect(Object.keys(armazem.conteudo())).toHaveLength(2);
  });

  test("somente leitura (sem LLM) cai na reserva quando não há cache", async () => {
    const falhas: unknown[] = [];
    const llm = comReserva(
      comCache(null, criarArmazemMemoria(), { versao: "v", modelo: "m" }),
      criarLlmFake(),
      (e) => falhas.push(e),
    );
    const saida = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos }));
    expect(saida.carta).toContain("Prezados");
    expect(falhas).toHaveLength(1);
  });

  test("JSON canônico ignora a ordem das chaves", () => {
    expect(jsonCanonico({ b: 1, a: [{ d: 2, c: undefined }] })).toBe('{"a":[{"d":2}],"b":1}');
  });
});
