/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  type FatoCitavel,
  type Segmento,
  numerosSemFonte,
  referenciaDoValor,
  referenciasDe,
} from "./justificativa";

const fatos: FatoCitavel[] = [
  { tipo: "fato", id: "fato:guia:op-g1-G1", descricao: "Guia op-g1-G1 do lote op-g1-lote2" },
  { tipo: "fato", id: "fato:item:i1", descricao: "Item i1 (procedimento 50001012)" },
  {
    tipo: "fato",
    id: "fato:glosa:i1",
    descricao: "Glosa 1801 sobre o item i1",
    dados: { codigoGlosa: "1801", valorGlosado: 4000 },
  },
  { tipo: "clausula", id: "clausula:c1", descricao: "O prazo de recurso é de 60 dias." },
  { tipo: "regra", id: "regra:campo_obrigatorio:G1:numeroCarteira", descricao: "falta o campo" },
];
const reais = (c: number) => `R$ ${c / 100}`;

describe("justificativa", () => {
  test("J1: as referências viram trechos curtos e legíveis, não ids", () => {
    const r = referenciasDe(fatos);
    expect(r.find((x) => x.fonteId === "fato:glosa:i1")?.texto).toBe("1801");
    expect(r.find((x) => x.fonteId === "fato:item:i1")?.texto).toBe("50001012");
    expect(r.find((x) => x.fonteId === "fato:guia:op-g1-G1")?.texto).toBe("G1");
    expect(r.find((x) => x.fonteId === "clausula:c1")?.texto).toBe(
      "O prazo de recurso é de 60 dias",
    );
  });

  test("J4: números digitados à mão são apontados; os das referências, não", () => {
    const segs: Segmento[] = [
      { tipo: "texto", texto: "Pagamos em 30 dias, glosa " },
      { tipo: "ref", fonteId: "fato:glosa:i1", texto: "1801" },
      { tipo: "texto", texto: " de R$ 1.200,50." },
    ];
    expect(numerosSemFonte(segs)).toEqual(["30", "1.200,50"]);
  });

  test("J6: o valor glosado é uma referência ligada ao fato da glosa; sem glosa, não há", () => {
    expect(referenciaDoValor(fatos, 4000, reais)).toEqual({
      fonteId: "fato:glosa:i1",
      tipo: "fato",
      rotulo: "Valor glosado R$ 40",
      texto: "R$ 40",
    });
    expect(referenciaDoValor([], 4000, reais)).toBeNull();
  });
});
