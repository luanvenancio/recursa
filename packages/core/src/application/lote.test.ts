import { describe, expect, test } from "bun:test";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import { criarValidadorXmlFake } from "../adapters/fake/validador-xml-fake";
import { conciliarLote, validarLote } from "./index";
import { injetarErros } from "../synthetic/erros";
import { gerarDados } from "../synthetic/gerador";

const dados = gerarDados(42);
const rotulados = injetarErros(dados, 42);
const porPlano = (esperado: string, mutacao?: string) => {
  const x = rotulados.find(
    (r) => r.rotulo.esperado === esperado && (!mutacao || r.rotulo.mutacao === mutacao),
  );
  if (!x) throw new Error(`sem lote ${esperado}`);
  return x;
};
const repos = () => criarRepositoriosFake({ contratos: dados.contratos });

describe("validarLote", () => {
  test("A1: lote válido é aceito e persistido", async () => {
    const x = porPlano("valido");
    const r = repos();
    const res = await validarLote(
      { repos: r, validadorXml: criarValidadorXmlFake() },
      { xml: x.xml, lote: x.lote },
    );
    expect(res._tag).toBe("ok");
    if (res._tag === "ok") {
      expect(res.valor.aceito).toBe(true);
      expect(res.valor.violacoes).toEqual([]);
    }
    expect((await r.lotes.buscar(x.lote.id))?.id).toBe(x.lote.id);
  });

  test("A2: XSD inválido reprova com erros e não persiste", async () => {
    const x = porPlano("valido");
    const r = repos();
    const validador = criarValidadorXmlFake(() => [{ mensagem: "campo ausente", linha: 3 }]);
    const res = await validarLote(
      { repos: r, validadorXml: validador },
      { xml: x.xml, lote: x.lote },
    );
    if (res._tag !== "ok") throw new Error("esperava ok");
    expect(res.valor.aceito).toBe(false);
    expect(res.valor.xsd.valid).toBe(false);
    expect(res.valor.xsd.erros).toEqual([{ mensagem: "campo ausente", linha: 3 }]);
    expect(await r.lotes.buscar(x.lote.id)).toBeNull();
  });

  test("A3: violação de contrato reprova (XSD passa) e não persiste", async () => {
    for (const mut of ["prazo_vencido", "campo_obrigatorio_ausente"]) {
      const x = porPlano("violacao_contrato", mut);
      const r = repos();
      const res = await validarLote(
        { repos: r, validadorXml: criarValidadorXmlFake() },
        { xml: x.xml, lote: x.lote },
      );
      if (res._tag !== "ok") throw new Error("esperava ok");
      expect(res.valor.xsd.valid).toBe(true);
      expect(res.valor.aceito).toBe(false);
      expect(res.valor.violacoes.map((v) => v.regra).sort()).toEqual(
        x.rotulo.violacoes.map((v) => v.regra).sort(),
      );
      expect(await r.lotes.buscar(x.lote.id)).toBeNull();
    }
  });

  test("A4: contrato inexistente e falha de port viram erro", async () => {
    const x = porPlano("valido");
    const semContrato = await validarLote(
      { repos: criarRepositoriosFake(), validadorXml: criarValidadorXmlFake() },
      { xml: x.xml, lote: x.lote },
    );
    expect(semContrato._tag === "erro" && semContrato.erro.tipo).toBe("contrato_nao_encontrado");

    const quebrado = criarValidadorXmlFake(() => {
      throw new Error("wasm caiu");
    });
    const falha = await validarLote(
      { repos: repos(), validadorXml: quebrado },
      { xml: x.xml, lote: x.lote },
    );
    expect(falha._tag === "erro" && falha.erro.tipo).toBe("falha_port");
  });
});

describe("conciliarLote", () => {
  const lote = dados.lotes[0];
  const dem = dados.demonstrativos[0];
  if (!lote || !dem) throw new Error("sem dados");

  test("A5: classifica e persiste as glosas conforme o gabarito", async () => {
    const r = repos();
    await r.lotes.salvar(lote);
    const res = await conciliarLote({ repos: r }, { loteId: lote.id, demonstrativo: dem.itens });
    if (res._tag !== "ok") throw new Error("esperava ok");
    const gab = dados.gabarito.conciliacao.filter((g) => g.loteId === lote.id);
    expect(res.valor.itens.length).toBe(gab.length);
    const esperadas = gab.filter(
      (g) => g.categoria === "pago_parcial" || g.categoria === "glosado_integral",
    );
    const salvas = await r.glosas.listarPorLote(lote.id);
    expect(salvas.map((g) => g.itemId).sort()).toEqual(esperadas.map((g) => g.itemId).sort());
    for (const g of salvas) {
      const e = esperadas.find((x) => x.itemId === g.itemId);
      if (!e) throw new Error("glosa sem gabarito");
      expect(g.valorGlosado).toBe(e.valorGlosado);
      expect(g.codigoGlosa).toBe(e.codigoGlosa as string);
    }
  });

  test("A5: lote inexistente e erro de domínio", async () => {
    const r = repos();
    const semLote = await conciliarLote({ repos: r }, { loteId: "zz", demonstrativo: [] });
    expect(semLote._tag === "erro" && semLote.erro.tipo).toBe("lote_nao_encontrado");

    await r.lotes.salvar(lote);
    const primeiro = dem.itens.find((i) => i.codigoGlosa);
    if (!primeiro) throw new Error("sem glosa");
    const { codigoGlosa: _, ...semCodigo } = primeiro;
    const res = await conciliarLote({ repos: r }, { loteId: lote.id, demonstrativo: [semCodigo] });
    expect(res._tag === "erro" && res.erro.tipo).toBe("dominio");
  });
});
