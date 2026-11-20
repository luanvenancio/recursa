import { describe, expect, test } from "bun:test";
import {
  type Contrato,
  type Glosa,
  type Guia,
  type ItemFaturado,
  type Lote,
  type Recurso,
  recursoLlmSaidaSchema,
} from "./index";

const valido = {
  carta: "Solicitamos a revisão da glosa.",
  xml: "<recursoGlosa/>",
  afirmacoes: [
    {
      texto: "A guia 123 foi glosada pelo código 1801.",
      fontes: [{ tipo: "fato", id: "guia:123" }],
    },
  ],
  justificativa: [
    { tipo: "texto", texto: "A guia " },
    { tipo: "ref", fonteId: "guia:123", texto: "123" },
  ],
};

describe("schema da saída do LlmPort", () => {
  test("A1: aceita saída válida", () => {
    expect(recursoLlmSaidaSchema.safeParse(valido).success).toBe(true);
  });

  test("A2: rejeita afirmação sem fontes", () => {
    const r = recursoLlmSaidaSchema.safeParse({
      ...valido,
      afirmacoes: [{ texto: "inventado", fontes: [] }],
    });
    expect(r.success).toBe(false);
  });

  test("rejeita justificativa vazia e referência sem fonte", () => {
    expect(recursoLlmSaidaSchema.safeParse({ ...valido, justificativa: [] }).success).toBe(false);
    const r = recursoLlmSaidaSchema.safeParse({
      ...valido,
      justificativa: [{ tipo: "ref", fonteId: "", texto: "x" }],
    });
    expect(r.success).toBe(false);
  });

  test("A2: rejeita carta vazia e tipo de fonte desconhecido", () => {
    expect(recursoLlmSaidaSchema.safeParse({ ...valido, carta: "" }).success).toBe(false);
    const r = recursoLlmSaidaSchema.safeParse({
      ...valido,
      afirmacoes: [{ texto: "x", fontes: [{ tipo: "opiniao", id: "1" }] }],
    });
    expect(r.success).toBe(false);
  });
});

describe("tipos de domínio exportados", () => {
  test("A3: tipos compõem entre si", () => {
    const item: ItemFaturado = {
      id: "i1",
      guiaNumero: "123",
      codigoProcedimento: "10101012",
      valorFaturado: 15000,
    };
    const guia: Guia = { numero: "123", itens: [item] };
    const lote: Lote = {
      id: "l1",
      clinicaId: "c1",
      operadoraId: "o1",
      competencia: "2026-10",
      dataEnvio: "2026-10-15",
      guias: [guia],
    };
    const glosa: Glosa = {
      itemId: "i1",
      guiaNumero: "123",
      codigoGlosa: "1801",
      valorGlosado: 5000,
    };
    const contrato: Contrato = {
      clinicaId: "c1",
      operadoraId: "o1",
      prazoEnvioDias: 30,
      prazoRecursoDias: 60,
      taxaExito: 0.2,
      camposObrigatorios: ["numeroCarteira"],
      clausulas: [{ id: "cl1", texto: "Prazo de recurso de 60 dias." }],
    };
    const recurso: Recurso = {
      id: "r1",
      itemId: glosa.itemId,
      status: "rascunho",
      carta: "c",
      xml: "<x/>",
      afirmacoes: valido.afirmacoes as Recurso["afirmacoes"],
    };
    expect([lote, contrato, recurso].length).toBe(3);
  });
});
