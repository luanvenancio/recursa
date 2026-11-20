import { describe, expect, test } from "bun:test";
import type { Hono } from "hono";
import { criarApp } from "./app";
import { COOKIE_VISITANTE, criarAppPorVisitante } from "./visitantes";
import { criarDepsDemo } from "./wiring";

type Fila = { ativa: { itemId: string }[]; expirados: { itemId: string }[] };

const criarDemo = async () =>
  criarApp(await criarDepsDemo(42), { reiniciar: () => criarDepsDemo(42) });

/** Navegador mínimo: guarda o cookie que a API mandar e devolve nas chamadas seguintes. */
function visitante(app: Hono) {
  let cookie: string | undefined;
  return {
    cookie: () => cookie,
    usarCookie: (valor: string) => {
      cookie = valor;
    },
    async chamar(caminho: string, metodo = "GET", corpo?: unknown) {
      const r = await app.request(caminho, {
        method: metodo,
        headers: {
          ...(cookie ? { cookie } : {}),
          ...(corpo === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
      });
      const recebido = r.headers.get("set-cookie");
      if (recebido) cookie = recebido.split(";")[0];
      return r;
    },
  };
}

const enviarPrimeiroDaFila = async (v: ReturnType<typeof visitante>) => {
  const fila = (await (await v.chamar("/fila")).json()) as Fila;
  const itemId = fila.ativa[0]?.itemId as string;
  const rec = (await (await v.chamar("/recursos", "POST", { itemId })).json()) as { id: string };
  await v.chamar(`/recursos/${rec.id}/aprovar`, "POST");
  expect((await v.chamar(`/recursos/${rec.id}/enviar`, "POST")).status).toBe(200);
  return itemId;
};

const pagamentos = async (v: ReturnType<typeof visitante>) =>
  ((await (await v.chamar("/pagamentos")).json()) as { pagamentos: unknown[] }).pagamentos;

describe("demo por visitante", () => {
  test("o que um visitante faz não aparece para o outro", async () => {
    const app = criarAppPorVisitante(criarDemo);
    const ana = visitante(app);
    const bia = visitante(app);
    const filaInicial = await (await bia.chamar("/fila")).json();

    const itemId = await enviarPrimeiroDaFila(ana);

    expect((await pagamentos(ana)).length).toBe(1);
    expect(await pagamentos(bia)).toEqual([]);
    expect(await (await bia.chamar("/fila")).json()).toEqual(filaInicial);
    const filaAna = (await (await ana.chamar("/fila")).json()) as Fila;
    expect(filaAna.ativa.some((i) => i.itemId === itemId)).toBe(false);
  }, 60_000);

  test("reiniciar a demo de um visitante não apaga a do outro", async () => {
    const app = criarAppPorVisitante(criarDemo);
    const ana = visitante(app);
    const bia = visitante(app);
    await enviarPrimeiroDaFila(ana);
    await enviarPrimeiroDaFila(bia);

    expect((await ana.chamar("/demo/reset", "POST")).status).toBe(200);

    expect(await pagamentos(ana)).toEqual([]);
    expect((await pagamentos(bia)).length).toBe(1);
  }, 60_000);

  test("a primeira resposta manda o cookie; com ele não manda de novo", async () => {
    const app = criarAppPorVisitante(criarDemo, {
      novoId: () => "11111111-1111-4111-8111-111111111111",
    });
    const primeira = await app.request("/fila");
    const cookie = primeira.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${COOKIE_VISITANTE}=11111111-1111-4111-8111-111111111111`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("Secure");

    const segunda = await app.request("/fila", {
      headers: { cookie: `${COOKIE_VISITANTE}=11111111-1111-4111-8111-111111111111` },
    });
    expect(segunda.headers.get("set-cookie")).toBeNull();
  }, 60_000);

  test("atrás de proxy https o cookie sai com Secure", async () => {
    const app = criarAppPorVisitante(criarDemo);
    const r = await app.request("/fila", { headers: { "x-forwarded-proto": "https" } });
    expect(r.headers.get("set-cookie")).toContain("Secure");
  }, 60_000);

  test("cookie que não é um id válido é trocado por um novo", async () => {
    const app = criarAppPorVisitante(criarDemo);
    const r = await app.request("/fila", {
      headers: { cookie: `${COOKIE_VISITANTE}=../../etc/passwd` },
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("set-cookie")).toMatch(new RegExp(`^${COOKIE_VISITANTE}=[0-9a-f-]{36};`));
  }, 60_000);

  test("/health responde sem criar demo nem cookie", async () => {
    let criadas = 0;
    const app = criarAppPorVisitante(() => {
      criadas++;
      return criarDemo();
    });
    const r = await app.request("/health");
    expect(await r.json()).toEqual({ status: "ok" });
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(criadas).toBe(0);
  });

  test("acima do limite sai a demo menos usada; quem volta recebe uma nova", async () => {
    const app = criarAppPorVisitante(criarDemo, { maximo: 2 });
    const ana = visitante(app);
    const bia = visitante(app);
    const caio = visitante(app);
    await enviarPrimeiroDaFila(ana);
    await enviarPrimeiroDaFila(bia);
    // Ana volta a usar: a menos usada passa a ser a Bia.
    expect((await pagamentos(ana)).length).toBe(1);

    await caio.chamar("/fila");

    expect((await pagamentos(ana)).length).toBe(1);
    expect(await pagamentos(bia)).toEqual([]);
  }, 60_000);

  test("falha ao criar a demo não fica guardada", async () => {
    let tentativas = 0;
    const app = criarAppPorVisitante(async () => {
      tentativas++;
      if (tentativas === 1) throw new Error("falhou");
      return criarDemo();
    });
    const ana = visitante(app);
    ana.usarCookie(`${COOKIE_VISITANTE}=22222222-2222-4222-8222-222222222222`);
    expect((await ana.chamar("/fila")).status).toBe(500);
    expect((await ana.chamar("/fila")).status).toBe(200);
  }, 60_000);
});
