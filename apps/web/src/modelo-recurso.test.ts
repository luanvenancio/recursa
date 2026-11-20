/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Recurso } from "./api";
import { modeloRecurso } from "./modelo-recurso";

const base: Recurso = {
  id: "rec-i1",
  itemId: "i1",
  status: "rascunho",
  carta: "Prezada operadora,\nA guia G1 foi glosada.\nSolicitamos a revisão da glosa.",
  xml: "<recursoGlosa/>",
  justificativa: [],
  fatos: [
    { tipo: "fato", id: "fato:glosa:i1", descricao: "Glosa 1801 sobre o item i1" },
    { tipo: "regra", id: "regra:prazo_envio:l1", descricao: "envio atrasado" },
    { tipo: "clausula", id: "clausula:geral", descricao: "Prazo de recurso de 60 dias" },
  ],
  afirmacoes: [
    { texto: "Glosa 1801 sobre o item i1.", fontes: [{ tipo: "fato", id: "fato:glosa:i1" }] },
    {
      texto: "Regra violada: envio atrasado.",
      fontes: [
        { tipo: "regra", id: "regra:prazo_envio:l1" },
        { tipo: "fato", id: "fato:inexistente" },
      ],
    },
  ],
};

describe("modeloRecurso", () => {
  test("A2: rascunho só pode ser aprovado; enviar fica bloqueado com motivo", () => {
    const m = modeloRecurso(base);
    expect(m.status).toEqual({ rotulo: "Rascunho", etapa: "rascunho" });
    expect(m.podeAprovar).toBe(true);
    expect(m.podeEnviar).toBe(false);
    expect(m.motivoEnvioBloqueado).toContain("Aprove o recurso");
  });

  test("A2: aprovado pode ser enviado e não aprovado de novo", () => {
    const m = modeloRecurso({ ...base, status: "aprovado" });
    expect(m.podeAprovar).toBe(false);
    expect(m.podeEnviar).toBe(true);
    expect(m.motivoEnvioBloqueado).toBeNull();
  });

  test("A2: respondido e enviado não têm ações; respondido traz o resultado", () => {
    for (const status of ["enviado", "respondido"] as const) {
      const m = modeloRecurso({ ...base, status, resultado: "pago", valorPago: 12345 });
      expect(m.podeAprovar).toBe(false);
      expect(m.podeEnviar).toBe(false);
    }
    const r = modeloRecurso({ ...base, status: "respondido", resultado: "pago", valorPago: 12345 });
    expect(r.resposta).toEqual({ resultado: "pago", valor: "R$ 123,45" });
    expect(
      modeloRecurso({ ...base, status: "respondido", resultado: "negado", valorPago: 0 }).resposta,
    ).toEqual({
      resultado: "negado",
      valor: "R$ 0,00",
    });
    expect(modeloRecurso(base).resposta).toBeNull();
  });

  test("A2: fatos com rótulo, carta em parágrafos e fontes resolvidas pelos fatos", () => {
    const m = modeloRecurso(base);
    expect(m.fatos.map((f) => f.rotuloTipo)).toEqual(["Fato", "Regra violada", "Cláusula"]);
    expect(m.paragrafos).toEqual([
      "Prezada operadora,",
      "A guia G1 foi glosada.",
      "Solicitamos a revisão da glosa.",
    ]);
    expect(m.afirmacoes[0]?.fontes).toEqual([
      {
        id: "fato:glosa:i1",
        rotuloTipo: "Fato",
        descricao: "Glosa 1801 sobre o item i1",
        semFato: false,
      },
    ]);
    const segunda = m.afirmacoes[1]?.fontes;
    expect(segunda?.[0]).toMatchObject({ descricao: "envio atrasado", semFato: false });
    expect(segunda?.[1]).toMatchObject({ id: "fato:inexistente", descricao: null, semFato: true });
  });

  test("A2: recurso sem fatos gravados não quebra", () => {
    const { fatos: _, ...semFatos } = base;
    const m = modeloRecurso(semFatos);
    expect(m.fatos).toEqual([]);
    expect(m.afirmacoes[0]?.fontes[0]?.semFato).toBe(true);
  });
});
