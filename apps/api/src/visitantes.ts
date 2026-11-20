import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { serialize } from "hono/utils/cookie";

export const COOKIE_VISITANTE = "recursa_visitante";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SETE_DIAS = 7 * 24 * 60 * 60;

type Demo = { fetch: (req: Request) => Response | Promise<Response> };

export type OpcoesVisitantes = {
  /** Máximo de demos em memória; acima disso sai a que está há mais tempo sem uso. */
  maximo?: number;
  novoId?: () => string;
  /** Campos extras do /health (ex.: modo do LLM). */
  saude?: () => Record<string, unknown>;
};

/**
 * Uma demo por visitante, identificado por cookie: o que uma pessoa faz (enviar recurso,
 * reiniciar a demo) não aparece para as outras. O estado é descartável: visitante
 * desconhecido, expulso por limite ou vindo depois de um restart recebe uma demo nova.
 */
export function criarAppPorVisitante(
  criarDemo: () => Promise<Demo>,
  opcoes: OpcoesVisitantes = {},
): Hono {
  const maximo = opcoes.maximo ?? 100;
  const novoId = opcoes.novoId ?? (() => crypto.randomUUID());
  // Map guarda a ordem de inserção; reinserir a cada uso deixa na frente a menos usada.
  const demos = new Map<string, Promise<Demo>>();

  const demoDe = (id: string): Promise<Demo> => {
    const existente = demos.get(id);
    demos.delete(id);
    const demo = existente ?? criarDemo();
    demos.set(id, demo);
    // Falha ao criar não fica guardada: a próxima requisição tenta de novo.
    if (!existente) demo.catch(() => demos.get(id) === demo && demos.delete(id));
    if (demos.size > maximo) {
      const menosUsada = demos.keys().next().value;
      if (menosUsada !== undefined) demos.delete(menosUsada);
    }
    return demo;
  };

  const app = new Hono();
  app.onError((_e, c) => c.json({ erro: { tipo: "falha_interna" } }, 500));

  // Fora do roteamento por visitante: a sonda do host não tem cookie e criaria uma demo por chamada.
  app.get("/health", (c) => c.json({ status: "ok", ...opcoes.saude?.() }));

  app.all("*", async (c) => {
    const recebido = getCookie(c, COOKIE_VISITANTE);
    const conhecido = recebido !== undefined && UUID.test(recebido);
    const id = conhecido ? recebido : novoId();
    const resposta = await (await demoDe(id)).fetch(c.req.raw);
    if (conhecido) return resposta;

    const https =
      new URL(c.req.url).protocol === "https:" || c.req.header("x-forwarded-proto") === "https";
    const comCookie = new Response(resposta.body, resposta);
    comCookie.headers.append(
      "set-cookie",
      serialize(COOKIE_VISITANTE, id, {
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        maxAge: SETE_DIAS,
        secure: https,
      }),
    );
    return comCookie;
  });

  return app;
}
