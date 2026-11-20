import { describe, expect, test } from "bun:test";
import { criarLlmFake } from "../adapters/fake/llm/llm-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import { gerarDados } from "../synthetic/gerador";
import { conciliarLote, gerarRecurso } from "./index";

const dados = gerarDados(42);

describe("gerarRecurso guarda os fatos citáveis", () => {
  test("A1: recurso traz fatos e toda fonte citada existe neles", async () => {
    const repos = criarRepositoriosFake({ contratos: dados.contratos });
    const lote = dados.lotes[0];
    const dem = dados.demonstrativos[0];
    if (!lote || !dem) throw new Error("sem dados");
    await repos.lotes.salvar(lote);
    const c = await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem.itens });
    if (c._tag !== "ok") throw new Error("conciliar falhou");
    const itemId = c.valor.glosas[0]?.itemId as string;

    const r = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
    if (r._tag !== "ok") throw new Error(`gerar falhou: ${JSON.stringify(r.erro)}`);

    const fatos = r.valor.fatos ?? [];
    expect(fatos.length).toBeGreaterThan(0);
    for (const f of fatos) {
      expect(f.descricao.length).toBeGreaterThan(0);
      expect(["fato", "regra", "clausula"]).toContain(f.tipo);
    }
    expect(fatos.map((f) => f.id)).toContain(`fato:glosa:${itemId}`);
    // o recurso leva a conta do item: faturado − pago = glosado
    const dadosGlosa = fatos.find((f) => f.id === `fato:glosa:${itemId}`)?.dados;
    expect(Number(dadosGlosa?.valorFaturado) - Number(dadosGlosa?.valorPagoDemonstrativo)).toBe(
      Number(dadosGlosa?.valorGlosado),
    );
    const ids = new Set(fatos.map((f) => `${f.tipo}|${f.id}`));
    for (const a of r.valor.afirmacoes) {
      for (const fonte of a.fontes) expect(ids.has(`${fonte.tipo}|${fonte.id}`)).toBe(true);
    }
    // o que foi gravado no repositório é o mesmo, com os fatos
    expect((await repos.recursos.buscar(r.valor.id))?.fatos).toEqual(fatos);
  });
});
