import { describe, expect, test } from "bun:test";
import type { Segmento } from "../../contracts";
import {
  LIMITE_JUSTIFICATIVA,
  formatarReais,
  montarXmlRecurso,
  numerosSemFonte,
  textoDe,
  validarJustificativa,
} from "./justificativa";

const fatos = [
  {
    tipo: "fato" as const,
    id: "fato:glosa:i1",
    descricao: "Glosa 1801 sobre o item i1",
    dados: { codigoGlosa: "1801", valorGlosado: 55500 },
  },
  {
    tipo: "fato" as const,
    id: "fato:guia:op-gama-G011",
    descricao: "Guia op-gama-G011 do lote l1",
  },
  {
    tipo: "clausula" as const,
    id: "clausula:c1",
    descricao: "Glosas por divergência de cobertura são passíveis de recurso.",
  },
];

const texto = (t: string): Segmento => ({ tipo: "texto", texto: t });
const ref = (fonteId: string, t: string): Segmento => ({ tipo: "ref", fonteId, texto: t });

describe("validarJustificativa", () => {
  test("aceita referências que batem com o fato e devolve texto, fontes e números sem fonte", () => {
    const r = validarJustificativa(
      [
        texto("Prezados, contestamos a glosa "),
        ref("fato:glosa:i1", "1801"),
        texto(" de "),
        ref("fato:glosa:i1", "R$ 555,00"),
        texto(" da guia "),
        ref("fato:guia:op-gama-G011", "G011"),
        texto(", há 30 dias."),
      ],
      fatos,
    );
    expect(r._tag).toBe("ok");
    if (r._tag !== "ok") return;
    expect(r.valor.texto).toBe(
      "Prezados, contestamos a glosa 1801 de R$ 555,00 da guia G011, há 30 dias.",
    );
    expect(r.valor.fontes).toEqual([
      { tipo: "fato", id: "fato:glosa:i1" },
      { tipo: "fato", id: "fato:guia:op-gama-G011" },
    ]);
    expect(r.valor.numerosSemFonte).toEqual(["30"]);
  });

  test("aceita o valor com espaço não separável (formato da tela)", () => {
    const r = validarJustificativa([ref("fato:glosa:i1", "R$ 555,00")], fatos);
    expect(r._tag).toBe("ok");
  });

  test("rejeita referência a fonte que o domínio não montou", () => {
    const r = validarJustificativa([ref("fato:inventado", "x")], fatos);
    expect(r).toEqual({
      _tag: "erro",
      erro: { motivo: "fonte_inexistente", fonteId: "fato:inventado" },
    });
  });

  test("rejeita referência cujo texto não vem do fato citado", () => {
    const r = validarJustificativa([ref("fato:glosa:i1", "R$ 999,00")], fatos);
    expect(r).toEqual({
      _tag: "erro",
      erro: { motivo: "ref_nao_confere", fonteId: "fato:glosa:i1", texto: "R$ 999,00" },
    });
  });

  test("rejeita texto sem nenhuma fonte e texto vazio", () => {
    expect(validarJustificativa([texto("Pague.")], fatos)).toEqual({
      _tag: "erro",
      erro: { motivo: "sem_fonte" },
    });
    expect(validarJustificativa([texto("   ")], fatos)).toEqual({
      _tag: "erro",
      erro: { motivo: "vazia" },
    });
  });

  test("rejeita texto acima do limite da operadora", () => {
    const longo = "a".repeat(LIMITE_JUSTIFICATIVA);
    const r = validarJustificativa([ref("fato:glosa:i1", "1801"), texto(longo)], fatos);
    expect(r).toEqual({
      _tag: "erro",
      erro: { motivo: "longa", tamanho: LIMITE_JUSTIFICATIVA + 4, limite: LIMITE_JUSTIFICATIVA },
    });
  });

  test("rejeita quebra de linha: é um parágrafo só", () => {
    const r = validarJustificativa([ref("fato:glosa:i1", "1801"), texto("\nx")], fatos);
    expect(r).toEqual({ _tag: "erro", erro: { motivo: "quebra_de_linha" } });
  });
});

describe("pedaços puros", () => {
  test("textoDe junta; números só contam fora de referências", () => {
    const segs = [texto("em 3 dias "), ref("fato:glosa:i1", "1801")];
    expect(textoDe(segs)).toBe("em 3 dias 1801");
    expect(numerosSemFonte(segs)).toEqual(["3"]);
  });

  test("formatarReais usa vírgula e ponto de milhar", () => {
    expect(formatarReais(55500)).toBe("R$ 555,00");
    expect(formatarReais(123456)).toBe("R$ 1.234,56");
  });

  test("XML leva o texto aprovado (escapado) e as fontes", () => {
    const xml = montarXmlRecurso({
      glosa: { fonteId: "fato:glosa:i1", codigo: "1801", valor: 55500 },
      texto: 'Prezados & "cia" <x>',
      fontes: [{ tipo: "fato", id: "fato:glosa:i1" }],
    });
    expect(xml).toContain('<glosa fonte="fato:glosa:i1" codigo="1801" valor="55500"/>');
    expect(xml).toContain(
      "<justificativa>Prezados &amp; &quot;cia&quot; &lt;x&gt;</justificativa>",
    );
    expect(xml).toContain('<fonte tipo="fato" id="fato:glosa:i1"/>');
  });
});
