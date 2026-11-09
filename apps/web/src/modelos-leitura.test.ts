/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ResultadoLote } from "./api";
import { modeloResultadoLote } from "./modelos";

const xsdInvalido = {
  valid: false,
  erros: [{ mensagem: "Schemas validity error : Element '{ns}valorUnitario': 'abc'", linha: 1 }],
};

describe("estado quando o parser não leu mas o XSD explica", () => {
  test("valor inválido com XSD inválido é erro de schema, não XML ilegível", () => {
    const r: ResultadoLote = {
      aceito: false,
      xsd: xsdInvalido,
      violacoes: [],
      leitura: { tipo: "valor_invalido", campo: "valorUnitario", valor: "abc" },
    };
    const m = modeloResultadoLote(r);
    expect(m.estado).toBe("rejeitado_xsd");
    expect(m.errosXsd[0]?.elemento).toBe("valorUnitario");
  });

  test("estrutura inválida com XSD inválido também é erro de schema", () => {
    const r: ResultadoLote = {
      aceito: false,
      xsd: xsdInvalido,
      violacoes: [],
      leitura: { tipo: "estrutura_invalida", detalhe: "guia incompleta" },
    };
    expect(modeloResultadoLote(r).estado).toBe("rejeitado_xsd");
  });

  test("XML malformado, ou ilegível mesmo com XSD válido, segue ilegível", () => {
    const malformado: ResultadoLote = {
      aceito: false,
      xsd: xsdInvalido,
      violacoes: [],
      leitura: { tipo: "xml_malformado", detalhe: "tag aberta" },
    };
    expect(modeloResultadoLote(malformado).estado).toBe("ilegivel");
    const xsdOkMasIlegivel: ResultadoLote = {
      aceito: false,
      xsd: { valid: true, erros: [] },
      violacoes: [],
      leitura: { tipo: "estrutura_invalida", detalhe: "tipo de guia não suportado" },
    };
    expect(modeloResultadoLote(xsdOkMasIlegivel).estado).toBe("ilegivel");
  });
});
