import { describe, expect, test } from "bun:test";
import type { ResultadoLote } from "./api";
import {
  agruparPorGuia,
  cruzar,
  inicial,
  lerLoteXml,
  podeEnviar,
  rejeicaoDe,
  relatorio,
  resumirDemonstrativo,
  situacao,
  traduzirXsd,
  transicao,
} from "./importar";

const NS = "{http://www.ans.gov.br/padroes/tiss/schemas}";
const guia = (n: string, total: string) =>
  `<ans:guiaSP-SADT><ans:cabecalhoGuia><ans:registroANS>999901</ans:registroANS><ans:numeroGuiaPrestador>${n}</ans:numeroGuiaPrestador></ans:cabecalhoGuia><ans:procedimentoExecutado><ans:dataExecucao>2026-10-15</ans:dataExecucao></ans:procedimentoExecutado><ans:valorTotal><ans:valorTotalGeral>${total}</ans:valorTotalGeral></ans:valorTotal></ans:guiaSP-SADT>`;
const XML = `<?xml version="1.0"?><ans:mensagemTISS xmlns:ans="x"><ans:cabecalho><ans:destino><ans:registroANS>999901</ans:registroANS></ans:destino></ans:cabecalho><ans:loteGuias><ans:numeroLote>alfa-lote2</ans:numeroLote>${guia("G1", "100.50")}${guia("G2", "20.00")}</ans:loteGuias></ans:mensagemTISS>`;
const DEM = [
  { guiaNumero: "G1", codigoProcedimento: "P", valorPago: 5000, codigoGlosa: "1801" },
  { guiaNumero: "G2", codigoProcedimento: "P", valorPago: 2000 },
];

const aceito = (sem = 0): ResultadoLote => ({
  aceito: true,
  xsd: { valid: true, erros: [] },
  violacoes: [],
  lote: { id: "alfa-lote2", competencia: "2026-10", dataEnvio: "2026-11-01" },
  conciliacao: {
    itens: [],
    glosas: [],
    demonstrativoSemCorrespondencia: Array.from({ length: sem }, () => DEM[1] as never),
  },
});

describe("leitura local", () => {
  test("lê do XML o lote, a operadora, a competência, as guias e o valor faturado", () => {
    const r = lerLoteXml(XML);
    expect(r).toEqual({
      ok: true,
      lote: {
        numeroLote: "alfa-lote2",
        registroANS: "999901",
        competencia: "2026-10",
        guias: ["G1", "G2"],
        valorFaturado: 12050,
      },
    });
  });
  test("arquivo que não é TISS é recusado antes de enviar", () => {
    expect(lerLoteXml("<nota/>").ok).toBe(false);
  });
  test("cruza as guias do lote com as do demonstrativo", () => {
    const r = lerLoteXml(XML);
    if (!r.ok) throw new Error();
    const dem = resumirDemonstrativo([
      ...DEM,
      { guiaNumero: "X9", codigoProcedimento: "P", valorPago: 0 },
    ]);
    expect(dem).toMatchObject({ linhas: 3, valorPago: 7000, comGlosa: 1 });
    expect(cruzar(r.lote, dem)).toEqual({ guiasLote: 2, noDemonstrativo: 2, estranhas: 1 });
  });
});

describe("tradução do xmllint", () => {
  test("campo faltando", () => {
    expect(
      traduzirXsd(
        `Schemas validity error : Element '${NS}cabecalhoGuia': Missing child element(s). Expected is ( ${NS}numeroGuiaPrestador ).`,
      ),
    ).toEqual({ campo: "numeroGuiaPrestador", texto: "Falta o número da guia." });
  });
  test("valor fora do formato", () => {
    expect(
      traduzirXsd(
        `Schemas validity error : Element '${NS}valorUnitario': 'abc' is not a valid value of the atomic type '${NS}st_decimal10-2'.`,
      ).texto,
    ).toBe('O valor unitário "abc" não está no formato aceito.');
  });
  test("versão fora da lista sugere a aceita mais nova", () => {
    expect(
      traduzirXsd(
        `Schemas validity error : Element '${NS}Padrao': [facet 'enumeration'] The value '9.99.99' is not an element of the set {'4.02.00', '4.03.00'}.`,
      ).texto,
    ).toBe('A versão do padrão TISS "9.99.99" não é aceita. Use 4.03.00.');
  });
  test("o que não reconhece passa adiante", () => {
    expect(traduzirXsd("algo novo").texto).toBe("algo novo");
  });
});

describe("rejeição", () => {
  test("XSD: usa a guia que o parser do servidor achou", () => {
    const r = rejeicaoDe({
      aceito: false,
      xsd: {
        valid: false,
        erros: [
          {
            mensagem: `Schemas validity error : Element '${NS}valorUnitario': 'abc' is not a valid value of the atomic type 't'.`,
            linha: 1,
          },
        ],
      },
      violacoes: [],
      leitura: { tipo: "valor_invalido", campo: "valorUnitario", valor: "abc", guiaNumero: "G7" },
    });
    expect(r.motivo).toBe("xsd");
    expect(r.problemas[0]).toMatchObject({ guia: "G7", campo: "valorUnitario" });
    expect(r.etapas.map((e) => e.ok)).toEqual([false, null, null]);
  });
  test("contrato: agrupa por guia, lote inteiro primeiro, e gera relatório", () => {
    const r = rejeicaoDe({
      aceito: false,
      xsd: { valid: true, erros: [] },
      violacoes: [
        { regra: "campo_obrigatorio", guiaNumero: "G2", campo: "indicacaoClinica", detalhe: "d2" },
        { regra: "prazo_envio", detalhe: "dp" },
      ],
    });
    expect(r.motivo).toBe("contrato");
    expect(agruparPorGuia(r.problemas).map((g) => g.guia)).toEqual([null, "G2"]);
    const texto = relatorio("lote.xml", r);
    expect(texto).toContain("Guia G2");
    expect(texto).toContain("Falta a indicação clínica, que o contrato exige.");
    expect(texto).toContain("(dp)");
  });
  test("XML malformado é ilegível", () => {
    const r = rejeicaoDe({
      aceito: false,
      xsd: { valid: false, erros: [{ mensagem: "parser error : x", linha: 1 }] },
      violacoes: [],
      leitura: { tipo: "xml_malformado", detalhe: "tag aberta" },
    });
    expect(r.motivo).toBe("ilegivel");
    expect(r.problemas).toHaveLength(1);
  });
});

describe("máquina de estados", () => {
  const comArquivos = () =>
    transicao(transicao(inicial, { tipo: "xml", nome: "l.xml", texto: XML }), {
      tipo: "dem",
      nome: "d.json",
      texto: JSON.stringify(DEM),
    });

  test("vazio → parcial → pronto", () => {
    expect(situacao(inicial)).toBe("vazio");
    const um = transicao(inicial, { tipo: "xml", nome: "l.xml", texto: XML });
    expect(situacao(um)).toBe("parcial");
    expect(podeEnviar(um)).toBe(false);
    expect(situacao(comArquivos())).toBe("pronto");
  });
  test("demonstrativo de outro lote: não combinam (mas dá para enviar assim mesmo)", () => {
    const e = transicao(transicao(inicial, { tipo: "xml", nome: "l.xml", texto: XML }), {
      tipo: "dem",
      nome: "d.json",
      texto: JSON.stringify([{ guiaNumero: "Z", codigoProcedimento: "P", valorPago: 1 }]),
    });
    expect(situacao(e)).toBe("nao_combinam");
    expect(podeEnviar(e)).toBe(true);
  });
  test("arquivo inválido fica marcado e não apaga o que já estava escolhido", () => {
    const e = transicao(comArquivos(), { tipo: "dem", nome: "x.json", texto: "{" });
    expect(e.invalido?.nome).toBe("x.json");
    expect(e.xml).not.toBeNull();
  });
  test("aceito, aceito com ressalvas, rejeitado, duplicado e falha", () => {
    const env = transicao(comArquivos(), { tipo: "enviar" });
    expect(env.fase.tipo).toBe("conferindo");
    const v = env.versao;
    expect(transicao(env, { tipo: "resposta", versao: v, resultado: aceito() }).fase).toEqual({
      tipo: "aceito",
      loteId: "alfa-lote2",
    });
    expect(transicao(env, { tipo: "resposta", versao: v, resultado: aceito(2) }).fase).toEqual({
      tipo: "ressalvas",
      loteId: "alfa-lote2",
      semCorrespondencia: 2,
    });
    expect(
      transicao(env, {
        tipo: "resposta",
        versao: v,
        resultado: { aceito: false, xsd: { valid: true, erros: [] }, violacoes: [] },
      }).fase.tipo,
    ).toBe("rejeitado");
    expect(
      transicao(env, { tipo: "erro", versao: v, erro: { tipo: "lote_ja_existe" } }).fase,
    ).toEqual({
      tipo: "duplicado",
      loteId: "alfa-lote2",
    });
    expect(transicao(env, { tipo: "erro", versao: v, erro: { tipo: "rede" } }).fase.tipo).toBe(
      "falha",
    );
  });
  test("resposta de um envio antigo é ignorada depois de trocar o arquivo", () => {
    const env = transicao(comArquivos(), { tipo: "enviar" });
    const trocado = transicao(env, { tipo: "remover", qual: "dem" });
    const depois = transicao(trocado, {
      tipo: "resposta",
      versao: env.versao,
      resultado: aceito(),
    });
    expect(depois.fase.tipo).toBe("editando");
  });
  test("recusado: só reenvia depois de trocar um arquivo", () => {
    const env = transicao(comArquivos(), { tipo: "enviar" });
    const rej = transicao(env, {
      tipo: "resposta",
      versao: env.versao,
      resultado: { aceito: false, xsd: { valid: true, erros: [] }, violacoes: [] },
    });
    expect(podeEnviar(rej)).toBe(false);
    const trocado = transicao(rej, { tipo: "xml", nome: "novo.xml", texto: XML });
    expect(trocado.fase.tipo).toBe("editando");
    expect(podeEnviar(trocado)).toBe(true);
  });
  test("não envia duas vezes", () => {
    const env = transicao(comArquivos(), { tipo: "enviar" });
    expect(transicao(env, { tipo: "enviar" })).toBe(env);
  });
});
