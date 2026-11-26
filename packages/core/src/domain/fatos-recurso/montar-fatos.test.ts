import { describe, expect, test } from "bun:test";
import type { Contrato, Glosa, Guia, ItemFaturado, Lote } from "../../contracts";
import type { Violacao } from "../validacao-contrato/validar";
import { type EntradaFatos, montarFatos } from "./montar-fatos";

const item: ItemFaturado = {
  id: "i1",
  guiaNumero: "G1",
  codigoProcedimento: "P1",
  valorFaturado: 10000,
};
const guia: Guia = { numero: "G1", itens: [item] };
const outraGuia: Guia = { numero: "G2", itens: [] };
const lote: Lote = {
  id: "l1",
  clinicaId: "c1",
  operadoraId: "o1",
  competencia: "2026-10",
  dataEnvio: "2026-12-05",
  guias: [guia, outraGuia],
};
const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 4000 };
const contrato: Contrato = {
  clinicaId: "c1",
  operadoraId: "o1",
  prazoEnvioDias: 30,
  prazoRecursoDias: 60,
  taxaExito: 0.2,
  camposObrigatorios: [],
  clausulas: [
    { id: "geral", texto: "Prazo de recurso de 60 dias." },
    { id: "especifica", texto: "Glosa 1801 é recorrível.", codigosGlosa: ["1801"] },
    { id: "outra", texto: "Só para 1705.", codigosGlosa: ["1705"] },
    { id: "vazia", texto: "Nunca.", codigosGlosa: [] },
  ],
};
const violacoes: Violacao[] = [
  { regra: "prazo_envio", detalhe: "atrasado" },
  { regra: "campo_obrigatorio", guiaNumero: "G1", campo: "numeroCarteira", detalhe: "falta" },
  { regra: "campo_obrigatorio", guiaNumero: "G2", campo: "registroANS", detalhe: "falta" },
];
const entrada: EntradaFatos = { lote, guia, item, glosa, contrato, violacoes };

const montar = (e: EntradaFatos = entrada) => {
  const r = montarFatos(e);
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor;
};

describe("montarFatos", () => {
  test("A1: fatos base de guia, item e glosa", () => {
    const { fatos } = montar();
    expect(fatos.slice(0, 3).map((f) => [f.tipo, f.id])).toEqual([
      ["fato", "fato:guia:G1"],
      ["fato", "fato:item:i1"],
      ["fato", "fato:glosa:i1"],
    ]);
    expect(fatos[2]?.dados).toMatchObject({ codigoGlosa: "1801", valorGlosado: 4000 });
    // a conta do item: faturado 10000 − pago 6000 = glosado 4000
    expect(fatos[2]?.dados).toMatchObject({ valorFaturado: 10000, valorPagoDemonstrativo: 6000 });
    expect(fatos[1]?.dados).toMatchObject({ codigoProcedimento: "P1", valorFaturado: 10000 });
  });

  test("A1: a glosa traz o motivo em palavras; código desconhecido não inventa texto", () => {
    expect(montar().fatos[2]?.dados).toMatchObject({
      motivoGlosa: "Autorização prévia não localizada",
    });
    const r = montarFatos({ ...entrada, glosa: { ...glosa, codigoGlosa: "9999" } });
    if (r._tag !== "ok") throw new Error("esperava ok");
    expect(r.valor.fatos[2]?.dados.motivoGlosa).toBeUndefined();
  });

  test("A2: regras só da guia do item + prazo do lote", () => {
    const ids = montar()
      .fatos.filter((f) => f.tipo === "regra")
      .map((f) => f.id);
    expect(ids).toEqual(["regra:prazo_envio:l1", "regra:campo_obrigatorio:G1:numeroCarteira"]);
  });

  test("A3: cláusulas relevantes ao código da glosa", () => {
    const ids = montar()
      .fatos.filter((f) => f.tipo === "clausula")
      .map((f) => f.id);
    expect(ids).toEqual(["clausula:geral", "clausula:especifica"]);
  });

  test("A3: a cláusula diz se nomeia o código da glosa ou vale para qualquer glosa", () => {
    const abrangencia = montar()
      .fatos.filter((f) => f.tipo === "clausula")
      .map((f) => f.dados.abrangencia);
    expect(abrangencia).toEqual(["geral", "codigo"]);
  });

  test("A4: existe distingue fonte montada de inventada", () => {
    const c = montar();
    expect(c.existe("fato", "fato:guia:G1")).toBe(true);
    expect(c.existe("clausula", "clausula:especifica")).toBe(true);
    expect(c.existe("fato", "fato:guia:ZZZ")).toBe(false);
    expect(c.existe("regra", "fato:guia:G1")).toBe(false);
    expect(c.existe("clausula", "clausula:outra")).toBe(false);
  });

  test("A5: entradas inconsistentes são erro", () => {
    expect(montarFatos({ ...entrada, glosa: { ...glosa, itemId: "x" } })._tag).toBe("erro");
    expect(montarFatos({ ...entrada, guia: outraGuia })._tag).toBe("erro");
    expect(montarFatos({ ...entrada, lote: { ...lote, guias: [outraGuia] } })._tag).toBe("erro");
    expect(montarFatos({ ...entrada, contrato: { ...contrato, operadoraId: "o9" } })._tag).toBe(
      "erro",
    );
  });

  test("A6: determinístico", () => {
    expect(montar().fatos).toEqual(montar().fatos);
  });
});
