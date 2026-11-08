import { describe, expect, test } from "bun:test";
import type { Contrato, Glosa, Guia, ItemFaturado, Lote } from "../../../contracts";
import { montarFatos } from "../../../domain/fatos-recurso/montar-fatos";
import { recursoLlmSaidaSchema } from "../../../ports";
import { criarLlmFake } from "./llm-fake";

const item: ItemFaturado = {
  id: "i1",
  guiaNumero: "G1",
  codigoProcedimento: "P1",
  valorFaturado: 10000,
};
const guia: Guia = { numero: "G1", itens: [item] };
const lote: Lote = {
  id: "l1",
  clinicaId: "c1",
  operadoraId: "o1",
  competencia: "2026-10",
  dataEnvio: "2026-12-05",
  guias: [guia],
};
const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 4000 };
const contrato: Contrato = {
  clinicaId: "c1",
  operadoraId: "o1",
  prazoEnvioDias: 30,
  prazoRecursoDias: 60,
  taxaExito: 0.2,
  camposObrigatorios: [],
  clausulas: [{ id: "geral", texto: "Prazo de recurso de 60 dias & <revisão>." }],
};

const conjunto = (violacoes = [{ regra: "prazo_envio" as const, detalhe: "envio atrasado" }]) => {
  const r = montarFatos({ lote, guia, item, glosa, contrato, violacoes });
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor;
};

describe("LlmPort fake", () => {
  const llm = criarLlmFake();

  test("A1: saída passa no schema Zod", async () => {
    const { fatos } = conjunto();
    const parsed = recursoLlmSaidaSchema.safeParse(await llm.redigirRecurso({ glosa, fatos }));
    expect(parsed.success).toBe(true);
  });

  test("A2: toda afirmação cita fato existente e aparece na carta", async () => {
    const c = conjunto();
    const saida = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos: c.fatos }));
    expect(saida.afirmacoes.length).toBe(c.fatos.length);
    for (const a of saida.afirmacoes) {
      expect(a.fontes.length).toBeGreaterThan(0);
      for (const f of a.fontes) expect(c.existe(f.tipo, f.id)).toBe(true);
      expect(saida.carta).toContain(a.texto);
    }
  });

  test("A3: determinístico", async () => {
    const { fatos } = conjunto();
    const a = await llm.redigirRecurso({ glosa, fatos });
    const b = await criarLlmFake().redigirRecurso({ glosa, fatos });
    expect(a).toEqual(b);
  });

  test("A4: sem fatos o schema rejeita; XML escapa caracteres especiais", async () => {
    const vazio = await llm.redigirRecurso({ glosa, fatos: [] });
    expect(recursoLlmSaidaSchema.safeParse(vazio).success).toBe(false);

    const { fatos } = conjunto();
    const saida = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos }));
    expect(saida.xml).toContain("&amp;");
    expect(saida.xml).toContain("&lt;revisão&gt;");
    expect(saida.xml).not.toContain("<revisão>");
  });

  test("XML: glosa vem do fato citado e caracteres de controle são removidos", async () => {
    const c = conjunto([{ regra: "prazo_envio" as const, detalhe: "atraso grave" }]);
    const saida = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos: c.fatos }));
    expect(saida.xml).toContain('<glosa fonte="fato:glosa:i1" codigo="1801" valor="4000"/>');
    expect(saida.xml).not.toContain("");
    expect(saida.carta).toContain("Regra violada: ");
    expect(saida.afirmacoes.some((a) => a.fontes[0]?.tipo === "clausula")).toBe(true);
    const semGlosa = c.fatos.filter((f) => f.tipo !== "fato");
    const out = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos: semGlosa }));
    expect(out.xml).not.toContain("<glosa");
  });
});
