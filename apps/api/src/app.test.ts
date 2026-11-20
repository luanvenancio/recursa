import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

const post = (app: ReturnType<typeof criarApp>, caminho: string, corpo?: unknown) =>
  app.request(caminho, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

async function novoApp() {
  const deps = await criarDepsDemo(42);
  return { app: criarApp(deps), deps };
}

describe("API", () => {
  test("health", async () => {
    const { app } = await novoApp();
    const r = await app.request("/health");
    expect(r.status).toBe(200);
  });

  test("A1: GET /fila traz 2+ operadoras ordenadas por score", async () => {
    const { app } = await novoApp();
    const r = await app.request("/fila");
    expect(r.status).toBe(200);
    const { ativa } = (await r.json()) as {
      ativa: { score: number; operadoraId: string; itemId: string }[];
    };
    expect(ativa.length).toBeGreaterThan(0);
    expect(new Set(ativa.map((i) => i.operadoraId)).size).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < ativa.length; i++) {
      expect((ativa[i - 1]?.score ?? 0) >= (ativa[i]?.score ?? 0)).toBe(true);
    }
  });

  test("a fila traz a taxa de êxito do contrato de cada glosa", async () => {
    const { app, deps } = await novoApp();
    const { ativa } = (await (await app.request("/fila")).json()) as {
      ativa: { operadoraId: string; taxaExito: number }[];
    };
    for (const i of ativa) {
      const c = await deps.repos.contratos.buscar("clinica-sint", i.operadoraId);
      expect(c).not.toBeNull();
      expect(i.taxaExito).toBe(c?.taxaExito as number);
    }
  });

  test("aprovar com a justificativa editada grava e envia o texto aprovado; inválida é 422", async () => {
    const { app } = await novoApp();
    const { ativa } = (await (await app.request("/fila")).json()) as {
      ativa: { itemId: string }[];
    };
    const alvo = ativa[0];
    if (!alvo) throw new Error("fila vazia");
    const rec = (await (await post(app, "/recursos", { itemId: alvo.itemId })).json()) as {
      id: string;
      justificativa: { tipo: string; fonteId?: string; texto: string }[];
    };
    const ref = rec.justificativa.find((s) => s.tipo === "ref");
    if (!ref) throw new Error("sem referência");

    const ruim = await post(app, `/recursos/${rec.id}/aprovar`, {
      justificativa: [{ tipo: "texto", texto: "Sem nenhuma fonte." }],
    });
    expect(ruim.status).toBe(422);
    expect(
      ((await ruim.json()) as { erro: { problema: { motivo: string } } }).erro.problema.motivo,
    ).toBe("sem_fonte");
    expect((await post(app, `/recursos/${rec.id}/aprovar`, { justificativa: "x" })).status).toBe(
      400,
    );

    const editada = [{ tipo: "texto", texto: "Editado pela faturista: " }, ref];
    const ok = await post(app, `/recursos/${rec.id}/aprovar`, { justificativa: editada });
    expect(ok.status).toBe(200);
    const aprovado = (await ok.json()) as { carta: string; xml: string };
    expect(aprovado.carta).toBe(`Editado pela faturista: ${ref.texto}`);
    expect(aprovado.xml).toContain("<justificativa>Editado pela faturista: ");
    const gravados = (await (await app.request("/recursos")).json()) as {
      recursos: { id: string; carta: string }[];
    };
    expect(gravados.recursos.find((r) => r.id === rec.id)?.carta).toBe(aprovado.carta);
  });

  test("A2: fluxo fila → gerar → enviar sem aprovar (409) → aprovar → enviar → pagamentos", async () => {
    const { app, deps } = await novoApp();
    const { ativa } = (await (await app.request("/fila")).json()) as {
      ativa: { itemId: string; operadoraId: string }[];
    };
    const alvo = ativa[0];
    if (!alvo) throw new Error("fila vazia");

    const gerado = await post(app, "/recursos", { itemId: alvo.itemId });
    expect(gerado.status).toBe(201);
    const rec = (await gerado.json()) as { id: string; status: string };
    expect(rec.status).toBe("rascunho");

    const semAprovar = await post(app, `/recursos/${rec.id}/enviar`);
    expect(semAprovar.status).toBe(409);
    expect(
      ((await (await app.request("/pagamentos")).json()) as { pagamentos: unknown[] }).pagamentos,
    ).toEqual([]);

    const aprovado = await post(app, `/recursos/${rec.id}/aprovar`);
    expect(aprovado.status).toBe(200);
    expect(((await aprovado.json()) as { status: string }).status).toBe("aprovado");

    const enviado = await post(app, `/recursos/${rec.id}/enviar`);
    expect(enviado.status).toBe(200);
    const { recurso, registro } = (await enviado.json()) as {
      recurso: { status: string };
      registro: { valorPago: number; taxaExito: number; taxaRegistrada: number };
    };
    expect(recurso.status).toBe("respondido");

    const lote = (await deps.repos.lotes.listar()).find((l) =>
      l.guias.some((g) => g.itens.some((i) => i.id === alvo.itemId)),
    );
    const contrato = await deps.repos.contratos.buscar(
      lote?.clinicaId as string,
      lote?.operadoraId as string,
    );
    expect(registro.taxaExito).toBe(contrato?.taxaExito as number);
    expect(registro.taxaRegistrada).toBe(
      Math.round(registro.valorPago * (contrato?.taxaExito ?? 0)),
    );

    const pags = (await (await app.request("/pagamentos")).json()) as { pagamentos: unknown[] };
    expect(pags.pagamentos.length).toBe(1);
    const fila = (await (await app.request("/fila")).json()) as { ativa: { itemId: string }[] };
    expect(fila.ativa.some((i) => i.itemId === alvo.itemId)).toBe(false);
    const recs = (await (await app.request("/recursos")).json()) as { recursos: unknown[] };
    expect(recs.recursos.length).toBe(1);
  });

  test("A3: entradas inválidas e erros mapeados", async () => {
    const { app } = await novoApp();
    expect((await post(app, "/recursos", {})).status).toBe(400);
    expect((await post(app, "/recursos", { itemId: 5 })).status).toBe(400);
    const malformado = await app.request("/recursos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{nao e json",
    });
    expect(malformado.status).toBe(400);
    expect((await post(app, "/recursos", { itemId: "nao-existe" })).status).toBe(404);
    expect((await post(app, "/recursos/zz/aprovar")).status).toBe(404);
    expect((await post(app, "/recursos/zz/enviar")).status).toBe(404);

    const { ativa } = (await (await app.request("/fila")).json()) as {
      ativa: { itemId: string }[];
    };
    const itemId = ativa[0]?.itemId as string;
    expect((await post(app, "/recursos", { itemId })).status).toBe(201);
    expect((await post(app, "/recursos", { itemId })).status).toBe(409);
    const corpo = (await (await post(app, "/recursos", { itemId })).json()) as {
      erro: { tipo: string };
    };
    expect(corpo.erro.tipo).toBe("recurso_ja_existe");
  });

  test("corpos extremos e exceção inesperada viram JSON de erro", async () => {
    const { app, deps } = await novoApp();
    expect((await post(app, "/recursos", { itemId: "" })).status).toBe(400);
    expect((await post(app, "/recursos", [])).status).toBe(400);
    expect((await post(app, "/recursos", null)).status).toBe(400);

    const quebrado = criarApp({
      ...deps,
      repos: {
        ...deps.repos,
        recursos: {
          ...deps.repos.recursos,
          listar: async () => {
            throw new Error("segredo interno");
          },
        },
      },
    });
    const r = await quebrado.request("/recursos");
    expect(r.status).toBe(500);
    const texto = await r.text();
    expect(JSON.parse(texto)).toEqual({ erro: { tipo: "falha_interna" } });
    expect(texto).not.toContain("segredo");
  });
});
