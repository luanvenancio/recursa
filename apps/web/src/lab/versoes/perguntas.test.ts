/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { perguntasDe } from "./perguntas";

type Fato = {
  tipo: "fato" | "regra" | "clausula";
  id: string;
  descricao: string;
  dados?: Record<string, string | number>;
};
const reais = (c: number) => `R$ ${c / 100}`;
const fatos = [
  {
    tipo: "fato" as const,
    id: "fato:guia:op-g1-G1",
    descricao: "Guia op-g1-G1 do lote op-g1-lote1",
    dados: { guiaNumero: "op-g1-G1", loteId: "op-g1-lote1", competencia: "2026-10" },
  },
  {
    tipo: "fato" as const,
    id: "fato:item:i1",
    descricao: "Item i1 (procedimento 50001012)",
  },
  {
    tipo: "fato" as const,
    id: "fato:glosa:i1",
    descricao: "Glosa 1801 sobre o item i1",
    dados: {
      codigoGlosa: "1801",
      valorGlosado: 4000,
      valorFaturado: 10000,
      valorPagoDemonstrativo: 6000,
    },
  },
];
const geral = {
  tipo: "clausula" as const,
  id: "clausula:geral",
  descricao: "O prazo de recurso é contado da data do demonstrativo.",
  dados: { abrangencia: "geral" },
};
const doCodigo = {
  tipo: "clausula" as const,
  id: "clausula:recorrivel",
  descricao: "Glosas por divergência de cobertura são passíveis de recurso.",
  dados: { abrangencia: "codigo" },
};
const carteira = {
  tipo: "regra" as const,
  id: "regra:campo_obrigatorio:op-g1-G1:numeroCarteira",
  descricao: "campo obrigatório numeroCarteira ausente",
};
const atraso = {
  tipo: "regra" as const,
  id: "regra:prazo_envio:op-g1-lote1",
  descricao: "envio fora do prazo",
};
const entrada = (extra: readonly Fato[], dias = 3) => ({
  item: { guiaNumero: "op-g1-G1", valorGlosado: 4000, codigoGlosa: "1801", diasRestantes: dias },
  fatos: [...fatos, ...extra],
  formatar: reais,
});

describe("perguntas da conferência", () => {
  test("P1: quatro perguntas, na ordem em que a faturista as faria", () => {
    expect(perguntasDe(entrada([geral])).map((p) => p.id)).toEqual([
      "pago",
      "guia",
      "clausula",
      "prazo",
    ]);
  });

  test("P2: guia sem erro responde Sim; com erro responde Não e diz o que falta", () => {
    const sim = perguntasDe(entrada([geral])).find((p) => p.id === "guia");
    expect(sim).toMatchObject({ resposta: "Sim", marca: "ok", frase: "A guia cumpre o contrato." });
    const nao = perguntasDe(entrada([geral, carteira, atraso])).find((p) => p.id === "guia");
    expect(nao).toMatchObject({ resposta: "Não", marca: "atencao", fonteId: carteira.id });
    expect(nao?.evidencia).toBe("Falta Número da carteira. O lote foi enviado fora do prazo.");
    expect(nao?.frase).toContain("A operadora pode ter razão");
  });

  test("P3: quanto foi pago vem da conta do demonstrativo", () => {
    const p = perguntasDe(entrada([geral])).find((x) => x.id === "pago");
    expect(p).toMatchObject({
      resposta: "R$ 60 de R$ 100",
      marca: "neutro",
      fonteId: "fato:glosa:i1",
      frase: "A operadora pagou R$ 60 de R$ 100.",
    });
    expect(p?.evidencia).toBe("Glosou R$ 40 (40% do apresentado).");
  });

  test("P4: contrato e prazo", () => {
    const c = perguntasDe(entrada([geral, doCodigo], 20));
    expect(c.find((p) => p.id === "clausula")).toMatchObject({
      resposta: "Sim",
      marca: "ok",
      fonteId: doCodigo.id,
      evidencia: doCodigo.descricao,
    });
    expect(c.find((p) => p.id === "prazo")).toMatchObject({
      resposta: "Sim, 20 dias",
      marca: "ok",
    });
    const s = perguntasDe(entrada([geral], 1));
    expect(s.find((p) => p.id === "clausula")).toMatchObject({
      resposta: "Não cita o código",
      marca: "atencao",
    });
    expect(s.find((p) => p.id === "prazo")).toMatchObject({
      resposta: "Sim, 1 dia",
      marca: "atencao",
    });
    expect(perguntasDe(entrada([geral], 0)).find((p) => p.id === "prazo")?.resposta).toBe(
      "Sim, hoje",
    );
    expect(perguntasDe(entrada([geral], -2)).find((p) => p.id === "prazo")).toMatchObject({
      resposta: "Não",
      marca: "atencao",
    });
  });
});
