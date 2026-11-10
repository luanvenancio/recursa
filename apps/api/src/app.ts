import {
  type ErroApp,
  aprovarRecurso,
  enviarRecurso,
  gerarRecurso,
  listarPagamentos,
  montarFilaRecurso,
  receberLote,
} from "@recursa/core";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { Deps } from "./wiring";

const gerarSchema = z.object({ itemId: z.string().min(1) });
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
    case "operadora_desconhecida":
      return 422;
    case "falha_port":
    case "saida_llm_invalida":
    case "fonte_inexistente":
      return 502;
  }
}

type Resultado<T> = { _tag: "ok"; valor: T } | { _tag: "erro"; erro: ErroApp };

/** API HTTP fina: valida a borda (Zod), chama a application e traduz erros. */
export function criarApp(deps: Deps): Hono {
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

  app.get("/fila", async (c) =>
    responder(c, await montarFilaRecurso({ repos: deps.repos, clock: deps.clock }), 200),
  );

  app.get("/demo/lotes", (c) => c.json({ exemplos: deps.exemplos }));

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

  app.post("/recursos/:id/aprovar", async (c) =>
    responder(
      c,
      await aprovarRecurso({ repos: deps.repos }, { recursoId: c.req.param("id") }),
      200,
    ),
  );

  app.post("/recursos/:id/enviar", async (c) =>
    responder(
      c,
      await enviarRecurso(
        { repos: deps.repos, operadora: deps.operadora, payment: deps.payment },
        { recursoId: c.req.param("id") },
      ),
      200,
    ),
  );

  return app;
}
