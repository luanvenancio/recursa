import { describe, expect, test } from "bun:test";
import { criarLlmFake } from "../adapters/fake/llm/llm-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import { injetarErros } from "../synthetic/erros";
import { gerarDados } from "../synthetic/gerador";
import type { LlmPort } from "../ports";
import { conciliarLote, gerarRecurso } from "./index";

const dados = gerarDados(42);
const achado = injetarErros(dados, 42).find((x) => x.rotulo.mutacao === "prazo_vencido");
if (!achado) throw new Error("sem lote com prazo vencido");
const prazo = achado;

async function ambiente() {
  const repos = criarRepositoriosFake({ contratos: dados.contratos });
  await repos.lotes.salvar(prazo.lote);
  const dem = dados.demonstrativos.find((d) => d.loteId === prazo.lote.id);
  const c = await conciliarLote(
    { repos },
    { loteId: prazo.lote.id, demonstrativo: dem?.itens ?? [] },
  );
  if (c._tag !== "ok" || c.valor.glosas.length === 0) throw new Error("sem glosas");
  return { repos, itemId: (c.valor.glosas[0] as { itemId: string }).itemId };
}

describe("gerarRecurso", () => {
  test("A2: grava rascunho com fontes existentes (fato e cláusula) e a justificativa sugerida", async () => {
    const { repos, itemId } = await ambiente();
    const r = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
    if (r._tag !== "ok") throw new Error(`esperava ok: ${JSON.stringify(r.erro)}`);
    expect(r.valor.id).toBe(`rec-${itemId}`);
    expect(r.valor.status).toBe("rascunho");
    expect(await repos.recursos.buscar(r.valor.id)).toEqual(r.valor);
    const ids = r.valor.afirmacoes.flatMap((a) => a.fontes.map((f) => f.id));
    expect(ids).toContain(`fato:glosa:${itemId}`);
    // A regra violada é erro da própria clínica: fica nos fatos, mas o recurso não a afirma.
    expect(r.valor.fatos?.map((f) => f.id)).toContain(`regra:prazo_envio:${prazo.lote.id}`);
    expect(ids).not.toContain(`regra:prazo_envio:${prazo.lote.id}`);
    expect(ids.some((id) => id.startsWith("clausula:"))).toBe(true);
    expect(r.valor.justificativa?.some((s) => s.tipo === "ref")).toBe(true);
  });

  test("A3: fonte inventada pelo LLM é erro e nada é gravado", async () => {
    const { repos, itemId } = await ambiente();
    const llm: LlmPort = {
      redigirRecurso: async () => ({
        carta: "c",
        xml: "<x/>",
        afirmacoes: [{ texto: "inventado", fontes: [{ tipo: "fato", id: "fato:inventado" }] }],
        justificativa: [{ tipo: "ref", fonteId: "fato:inventado", texto: "x" }],
      }),
    };
    const r = await gerarRecurso({ repos, llm }, { itemId });
    expect(r._tag === "erro" && r.erro.tipo).toBe("fonte_inexistente");
    expect(await repos.recursos.listar()).toEqual([]);
  });

  test("A4: saída malformada e exceção do LLM", async () => {
    const { repos, itemId } = await ambiente();
    const malformado: LlmPort = { redigirRecurso: async () => ({ carta: 1 }) };
    const a = await gerarRecurso({ repos, llm: malformado }, { itemId });
    expect(a._tag === "erro" && a.erro.tipo).toBe("saida_llm_invalida");
    const quebrado: LlmPort = {
      redigirRecurso: async () => {
        throw new Error("provider caiu");
      },
    };
    const b = await gerarRecurso({ repos, llm: quebrado }, { itemId });
    expect(b._tag === "erro" && b.erro.tipo).toBe("falha_port");
    expect(await repos.recursos.listar()).toEqual([]);
  });

  test("A5: item sem glosa e recurso duplicado", async () => {
    const { repos, itemId } = await ambiente();
    const semGlosa = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId: "zz" });
    expect(semGlosa._tag === "erro" && semGlosa.erro.tipo).toBe("glosa_nao_encontrada");
    await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
    const dup = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
    expect(dup._tag === "erro" && dup.erro.tipo).toBe("recurso_ja_existe");
    expect((await repos.recursos.listar()).length).toBe(1);
  });
});
