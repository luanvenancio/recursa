/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ResultadoLote } from "./api";
import { mensagemDeErro, modeloResultadoLote } from "./modelos";

const NS = "{http://www.ans.gov.br/padroes/tiss/schemas}";
const xsdOk = { valid: true, erros: [] };

describe("modeloResultadoLote", () => {
  test("A3: erro de schema vira linha + elemento", () => {
    const r: ResultadoLote = {
      aceito: false,
      xsd: {
        valid: false,
        erros: [
          {
            mensagem: `Schemas validity error : Element '${NS}Padrao': [facet 'enumeration'] The value '9.99.99' is not an element of the set {'4.03.00'}.`,
            linha: 16,
          },
          { mensagem: "Schemas validity error : algo sem elemento", linha: null },
        ],
      },
      violacoes: [],
    };
    const m = modeloResultadoLote(r);
    expect(m.estado).toBe("rejeitado_xsd");
    expect(m.errosXsd[0]).toMatchObject({ linha: 16, elemento: "Padrao", rotuloLinha: "linha 16" });
    expect(m.errosXsd[1]).toMatchObject({
      linha: null,
      elemento: null,
      rotuloLinha: "linha desconhecida",
    });
  });

  test("A3: violações de contrato com rótulo e localização", () => {
    const r: ResultadoLote = {
      aceito: false,
      xsd: xsdOk,
      violacoes: [
        { regra: "prazo_envio", detalhe: "envio em 2026-12-01 excede o prazo" },
        {
          regra: "campo_obrigatorio",
          guiaNumero: "G1",
          campo: "indicacaoClinica",
          detalhe: "ausente",
        },
      ],
    };
    const m = modeloResultadoLote(r);
    expect(m.estado).toBe("rejeitado_contrato");
    expect(m.violacoes).toEqual([
      {
        regra: "prazo_envio",
        rotulo: "Prazo de envio vencido",
        localizacao: "lote inteiro",
        detalhe: "envio em 2026-12-01 excede o prazo",
      },
      {
        regra: "campo_obrigatorio",
        rotulo: "Campo obrigatório ausente",
        localizacao: "guia G1 · campo indicacaoClinica",
        detalhe: "ausente",
      },
    ]);
  });

  test("A3: aceito traz resumo; XML ilegível é um estado próprio", () => {
    const aceito: ResultadoLote = {
      aceito: true,
      xsd: xsdOk,
      violacoes: [],
      lote: { id: "alfa-lote1", competencia: "2026-08", dataEnvio: "2026-09-10" },
      conciliacao: {
        itens: [
          { itemId: "a", categoria: "pago_integral" },
          { itemId: "b", categoria: "glosado_integral" },
        ],
        glosas: [{ itemId: "b" }],
        demonstrativoSemCorrespondencia: [
          { guiaNumero: "G9", codigoProcedimento: "P9", valorPago: 1 },
        ],
      },
    };
    const m = modeloResultadoLote(aceito);
    expect(m.estado).toBe("aceito");
    expect(m.resumo).toEqual({
      loteId: "alfa-lote1",
      itens: 2,
      glosas: 1,
      linhasSemCorrespondencia: 1,
    });

    const ilegivel: ResultadoLote = {
      aceito: false,
      xsd: { valid: false, erros: [{ mensagem: "x", linha: 1 }] },
      violacoes: [],
      leitura: { tipo: "xml_malformado", detalhe: "tag aberta" },
    };
    const mi = modeloResultadoLote(ilegivel);
    expect(mi.estado).toBe("ilegivel");
    expect(mi.errosXsd.length).toBe(1);
  });
});

describe("mensagemDeErro", () => {
  test("A4: todos os tipos de erro da API têm texto em português", () => {
    const tipos = [
      "contrato_nao_encontrado",
      "lote_nao_encontrado",
      "glosa_nao_encontrada",
      "recurso_nao_encontrado",
      "operadora_desconhecida",
      "estado_invalido",
      "recurso_ja_existe",
      "lote_ja_existe",
      "dominio",
      "falha_port",
      "saida_llm_invalida",
      "fonte_inexistente",
      "corpo_invalido",
      "requisicao_invalida",
      "falha_interna",
      "rede",
      "resposta_invalida",
    ];
    for (const tipo of tipos) {
      const msg = mensagemDeErro({ tipo });
      expect(msg.length).toBeGreaterThan(10);
      expect(msg).not.toContain(tipo);
    }
    expect(mensagemDeErro({ tipo: "tipo_novo_qualquer" })).toContain("tipo_novo_qualquer");
    expect(
      mensagemDeErro({ tipo: "estado_invalido", status: "rascunho", esperado: "aprovado" }),
    ).toContain("rascunho");
  });
});
