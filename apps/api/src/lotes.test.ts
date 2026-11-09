import { describe, expect, test } from "bun:test";
import { gerarDados, injetarErros } from "@recursa/core";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

const dados = gerarDados(42);
const rotulados = injetarErros(dados, 42);

const achar = (esperado: string, mutacao?: string) => {
  const x = rotulados.find(
    (r) => r.rotulo.esperado === esperado && (!mutacao || r.rotulo.mutacao === mutacao),
  );
  if (!x) throw new Error(`sem lote ${esperado}/${mutacao}`);
  return x;
};

const demonstrativoDe = (loteId: string) =>
  dados.demonstrativos.find((d) => d.loteId === loteId)?.itens ?? [];

async function novoApp() {
  const deps = await criarDepsDemo(42, { semLotes: true });
  return { app: criarApp(deps), deps };
}

const enviar = (app: ReturnType<typeof criarApp>, corpo: unknown) =>
  app.request("/lotes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });

type Rejeicao = {
  aceito: boolean;
  xsd: { valid: boolean; erros: { mensagem: string; linha: number | null }[] };
  violacoes: { regra: string; guiaNumero?: string; campo?: string }[];
  leitura?: { tipo: string };
};

const filaVazia = async (app: ReturnType<typeof criarApp>) => {
  const { ativa, expirados } = (await (await app.request("/fila")).json()) as {
    ativa: unknown[];
    expirados: unknown[];
  };
  return ativa.length + expirados.length === 0;
};

describe("POST /lotes", () => {
  test("A1: lote válido é aceito, conciliado e aparece na fila", async () => {
    const { app } = await novoApp();
    const x = achar("valido");
    const r = await enviar(app, { xml: x.xml, demonstrativo: demonstrativoDe(x.lote.id) });
    expect(r.status).toBe(201);
    const corpo = (await r.json()) as {
      aceito: boolean;
      conciliacao: { glosas: { itemId: string }[] };
    };
    expect(corpo.aceito).toBe(true);

    const esperadas = dados.gabarito.conciliacao.filter(
      (g) =>
        g.loteId === x.lote.id &&
        (g.categoria === "pago_parcial" || g.categoria === "glosado_integral"),
    );
    expect(corpo.conciliacao.glosas.map((g) => g.itemId).sort()).toEqual(
      esperadas.map((g) => g.itemId).sort(),
    );
    const fila = (await (await app.request("/fila")).json()) as {
      ativa: { itemId: string }[];
      expirados: { itemId: string }[];
    };
    const naFila = [...fila.ativa, ...fila.expirados].map((i) => i.itemId).sort();
    expect(naFila).toEqual(esperadas.map((g) => g.itemId).sort());
  }, 30_000);

  test("A2 (critério 1): erro de schema é rejeitado com localização e nada é salvo", async () => {
    const { app, deps } = await novoApp();
    const x = achar("erro_schema");
    const r = await enviar(app, { xml: x.xml, demonstrativo: demonstrativoDe(x.lote.id) });
    expect(r.status).toBe(422);
    const corpo = (await r.json()) as Rejeicao;
    expect(corpo.aceito).toBe(false);
    expect(corpo.xsd.valid).toBe(false);
    expect(corpo.xsd.erros.some((e) => e.mensagem.includes(x.rotulo.elemento ?? "?"))).toBe(true);
    expect(corpo.xsd.erros[0]?.linha).toBeGreaterThan(0);
    expect(await deps.repos.lotes.listar()).toEqual([]);
    expect(await filaVazia(app)).toBe(true);
  }, 30_000);

  test("A3 (critério 2): violação de contrato passa no XSD e é rejeitada pela regra", async () => {
    for (const mutacao of ["prazo_vencido", "campo_obrigatorio_ausente"]) {
      const { app, deps } = await novoApp();
      const x = achar("violacao_contrato", mutacao);
      const r = await enviar(app, { xml: x.xml, demonstrativo: demonstrativoDe(x.lote.id) });
      expect(r.status).toBe(422);
      const corpo = (await r.json()) as Rejeicao;
      expect(corpo.aceito).toBe(false);
      expect(corpo.xsd.valid).toBe(true);
      const chave = (v: { regra: string; guiaNumero?: string; campo?: string }) =>
        `${v.regra}|${v.guiaNumero ?? ""}|${v.campo ?? ""}`;
      expect(corpo.violacoes.map(chave).sort()).toEqual(x.rotulo.violacoes.map(chave).sort());
      expect(await deps.repos.lotes.listar()).toEqual([]);
      expect(await filaVazia(app)).toBe(true);
    }
  }, 60_000);

  test("A4: corpo inválido, operadora desconhecida, XML malformado e corpo grande", async () => {
    const { app } = await novoApp();
    const x = achar("valido");
    const dem = demonstrativoDe(x.lote.id);

    expect((await enviar(app, {})).status).toBe(400);
    expect((await enviar(app, { xml: "", demonstrativo: [] })).status).toBe(400);
    expect((await enviar(app, { xml: x.xml, demonstrativo: [{ guiaNumero: "g" }] })).status).toBe(
      400,
    );
    expect((await enviar(app, "{nao e json")).status).toBe(400);

    const desconhecida = x.xml.replaceAll("<ans:registroANS>999", "<ans:registroANS>888");
    const r1 = await enviar(app, { xml: desconhecida, demonstrativo: dem });
    expect(r1.status).toBe(422);
    expect(((await r1.json()) as { erro: { tipo: string } }).erro.tipo).toBe(
      "operadora_desconhecida",
    );

    const r2 = await enviar(app, { xml: "<ans:mensagemTISS><ans:cabecalho>", demonstrativo: dem });
    expect(r2.status).toBe(422);
    const malformado = (await r2.json()) as Rejeicao;
    expect(malformado.aceito).toBe(false);
    expect(malformado.xsd.valid).toBe(false);
    expect(malformado.leitura?.tipo).toBe("xml_malformado");

    const grande = await enviar(app, { xml: "x".repeat(3_000_000), demonstrativo: [] });
    expect(grande.status).toBe(413);
  }, 30_000);

  test("rodada 2: conciliação inválida não deixa lote salvo; reenvio é 409; linhas sobrando são reportadas", async () => {
    const { app, deps } = await novoApp();
    const x = achar("valido");
    const dem = demonstrativoDe(x.lote.id);

    const duplicado = await enviar(app, { xml: x.xml, demonstrativo: [...dem, dem[0]] });
    expect(duplicado.status).toBe(422);
    expect(((await duplicado.json()) as { erro: { tipo: string } }).erro.tipo).toBe("dominio");
    expect(await deps.repos.lotes.listar()).toEqual([]);
    expect(await deps.repos.glosas.listarPorLote(x.lote.id.replace(/^op-/, ""))).toEqual([]);

    const extra = { guiaNumero: "G-NAO-EXISTE", codigoProcedimento: "P0", valorPago: 10 };
    const ok = await enviar(app, { xml: x.xml, demonstrativo: [...dem, extra] });
    expect(ok.status).toBe(201);
    const corpo = (await ok.json()) as {
      conciliacao: { demonstrativoSemCorrespondencia: unknown[]; glosas: unknown[] };
    };
    expect(corpo.conciliacao.demonstrativoSemCorrespondencia).toEqual([extra]);

    const antes = (await deps.repos.glosas.listarPorLote(x.lote.id.replace(/^op-/, ""))).length;
    expect(antes).toBe(corpo.conciliacao.glosas.length);
    const reenvio = await enviar(app, { xml: x.xml, demonstrativo: [] });
    expect(reenvio.status).toBe(409);
    expect(((await reenvio.json()) as { erro: { tipo: string } }).erro.tipo).toBe("lote_ja_existe");
    const depois = (await deps.repos.glosas.listarPorLote(x.lote.id.replace(/^op-/, ""))).length;
    expect(depois).toBe(antes);
  }, 30_000);
});
