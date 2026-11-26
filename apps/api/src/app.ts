import {
  type ErroApp,
  aprovarRecurso,
  checarRecurso,
  enviarRecurso,
  gerarRecurso,
  listarPagamentos,
  montarFilaRecurso,
  receberLote,
  segmentoSchema,
} from "@recursa/core";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { Deps } from "./wiring";

const gerarSchema = z.object({ itemId: z.string().min(1) });
// Corte do "vale recorrer", em centavos de retorno esperado (teto de R$ 1 milhão).
const corteSchema = z.coerce.number().int().min(0).max(100_000_000);
// Sem corpo, aprova o rascunho como está; com `justificativa`, aprova o texto que a faturista editou.
const aprovarSchema = z.object({ justificativa: z.array(segmentoSchema).min(1).optional() });
const loteSchema = z.object({
  xml: z.string().min(1),
  demonstrativo: z.array(
    z.object({
      guiaNumero: z.string().min(1),
      codigoProcedimento: z.string().min(1),
      valorPago: z.number().int().nonnegative(),
      codigoGlosa: z.string().min(1).optional(),
    }),
  ),
});
const LIMITE_CORPO = 2 * 1024 * 1024;

/** Mapa de erro de aplicação → status HTTP. */
export function statusDe(e: ErroApp): ContentfulStatusCode {
  switch (e.tipo) {
    case "contrato_nao_encontrado":
    case "lote_nao_encontrado":
    case "glosa_nao_encontrada":
    case "recurso_nao_encontrado":
      return 404;
    case "estado_invalido":
    case "recurso_ja_existe":
    case "lote_ja_existe":
      return 409;
    case "dominio":
    case "justificativa_invalida":
    case "checagem_reprovada":
    case "operadora_desconhecida":
      return 422;
    case "falha_port":
    case "saida_llm_invalida":
    case "fonte_inexistente":
      return 502;
  }
}

type Resultado<T> = { _tag: "ok"; valor: T } | { _tag: "erro"; erro: ErroApp };

export type OpcoesApp = {
  /**
   * Habilita `POST /demo/reset`: recria as dependências (repositórios, relógio, fakes)
   * no estado inicial, para repetir a demo sem reiniciar o processo.
   */
  reiniciar?: () => Promise<Deps>;
};

/** API HTTP fina: valida a borda (Zod), chama a application e traduz erros. */
export function criarApp(depsIniciais: Deps, opcoes: OpcoesApp = {}): Hono {
  let deps = depsIniciais;
  const app = new Hono();
  const responder = <T extends object>(c: Context, r: Resultado<T>, ok: ContentfulStatusCode) =>
    r._tag === "ok" ? c.json(r.valor, ok) : c.json({ erro: r.erro }, statusDe(r.erro));

  // Exceção inesperada (ex.: port que lança) vira JSON 500, sem vazar detalhe interno.
  app.onError((e, c) =>
    e instanceof HTTPException
      ? c.json({ erro: { tipo: "requisicao_invalida", detalhe: e.message } }, e.status)
      : c.json({ erro: { tipo: "falha_interna" } }, 500),
  );

  app.get("/health", (c) => c.json({ status: "ok" }));

  app.get("/fila", async (c) => {
    const bruto = c.req.query("corte");
    const corte = bruto === undefined ? undefined : corteSchema.safeParse(bruto);
    if (corte && !corte.success) {
      return c.json({ erro: { tipo: "corte_invalido", detalhe: corte.error.flatten() } }, 400);
    }
    return responder(
      c,
      await montarFilaRecurso(
        { repos: deps.repos, clock: deps.clock },
        corte ? { corte: corte.data } : {},
      ),
      200,
    );
  });

  app.get("/demo/lotes", (c) => c.json({ exemplos: deps.exemplos }));
  app.get("/operadoras", (c) => c.json({ operadoras: deps.operadoras }));

  const reiniciar = opcoes.reiniciar;
  if (reiniciar) {
    app.post("/demo/reset", async (c) => {
      deps = await reiniciar();
      return c.json({ status: "ok" });
    });
  }

  app.get("/recursos", async (c) => c.json({ recursos: await deps.repos.recursos.listar() }));
  app.get("/pagamentos", async (c) => {
    const r = await listarPagamentos({ repos: deps.repos });
    if (r._tag === "erro") return c.json({ erro: r.erro }, statusDe(r.erro));
    return c.json({ pagamentos: r.valor });
  });

  app.post("/lotes", bodyLimit({ maxSize: LIMITE_CORPO }), async (c) => {
    const corpo = loteSchema.safeParse(await c.req.json().catch(() => undefined));
    if (!corpo.success) {
      return c.json({ erro: { tipo: "corpo_invalido", detalhe: corpo.error.flatten() } }, 400);
    }
    const demonstrativo = corpo.data.demonstrativo.map((d) => ({
      guiaNumero: d.guiaNumero,
      codigoProcedimento: d.codigoProcedimento,
      valorPago: d.valorPago,
      ...(d.codigoGlosa !== undefined ? { codigoGlosa: d.codigoGlosa } : {}),
    }));
    const r = await receberLote(
      { repos: deps.repos, validadorXml: deps.validadorXml, identificar: deps.identificar },
      { xml: corpo.data.xml, demonstrativo },
    );
    if (r._tag === "erro") return c.json({ erro: r.erro }, statusDe(r.erro));
    return c.json(r.valor, r.valor.aceito ? 201 : 422);
  });

  app.post("/recursos", async (c) => {
    const corpo = gerarSchema.safeParse(await c.req.json().catch(() => undefined));
    if (!corpo.success) {
      return c.json({ erro: { tipo: "corpo_invalido", detalhe: corpo.error.flatten() } }, 400);
    }
    return responder(
      c,
      await gerarRecurso({ repos: deps.repos, llm: deps.llm }, { itemId: corpo.data.itemId }),
      201,
    );
  });

  app.post("/recursos/:id/aprovar", async (c) => {
    const bruto = await c.req.text();
    const corpo = aprovarSchema.safeParse(bruto === "" ? {} : await c.req.json().catch(() => null));
    if (!corpo.success) {
      return c.json({ erro: { tipo: "corpo_invalido", detalhe: corpo.error.flatten() } }, 400);
    }
    return responder(
      c,
      await aprovarRecurso(
        { repos: deps.repos },
        {
          recursoId: c.req.param("id"),
          ...(corpo.data.justificativa ? { justificativa: corpo.data.justificativa } : {}),
        },
      ),
      200,
    );
  });

  // O que a tela mostra antes do botão de enviar; o envio aplica as mesmas checagens.
  app.get("/recursos/:id/checagens", async (c) =>
    responder(
      c,
      await checarRecurso(
        { repos: deps.repos, clock: deps.clock },
        { recursoId: c.req.param("id") },
      ),
      200,
    ),
  );

  app.post("/recursos/:id/enviar", async (c) =>
    responder(
      c,
      await enviarRecurso(
        {
          repos: deps.repos,
          clock: deps.clock,
          operadora: deps.operadora,
          payment: deps.payment,
        },
        { recursoId: c.req.param("id") },
      ),
      200,
    ),
  );

  return app;
}
