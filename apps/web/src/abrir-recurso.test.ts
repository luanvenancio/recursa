/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Recurso } from "./api";
import { abrirOuGerar } from "./abrir-recurso";

const rec = (itemId: string): Recurso => ({
  id: `rec-${itemId}`,
  itemId,
  status: "rascunho",
  carta: "c",
  xml: "<x/>",
  afirmacoes: [],
  justificativa: [],
});

type Cliente = Parameters<typeof abrirOuGerar>[0];

function cliente(opcoes: {
  listas: Recurso[][];
  gerar: (itemId: string) => ReturnType<Cliente["gerarRecurso"]>;
}) {
  const chamadas: string[] = [];
  const c: Cliente = {
    recursos: async () => {
      chamadas.push("listar");
      const dados = { recursos: opcoes.listas.shift() ?? [] };
      return { ok: true, status: 200, dados };
    },
    gerarRecurso: (itemId) => {
      chamadas.push(`gerar:${itemId}`);
      return opcoes.gerar(itemId);
    },
  };
  return { c, chamadas };
}

describe("abrirOuGerar", () => {
  test("sem item: só lista", async () => {
    const { c, chamadas } = cliente({
      listas: [[rec("a")]],
      gerar: async () => {
        throw new Error("x");
      },
    });
    const r = await abrirOuGerar(c, null);
    expect(r).toEqual({ ok: true, recursos: [rec("a")], selecionado: null });
    expect(chamadas).toEqual(["listar"]);
  });

  test("recurso existente é aberto sem gerar de novo", async () => {
    const { c, chamadas } = cliente({
      listas: [[rec("a"), rec("b")]],
      gerar: async () => {
        throw new Error("x");
      },
    });
    const r = await abrirOuGerar(c, "b");
    expect(r).toMatchObject({ ok: true, selecionado: "rec-b" });
    expect(chamadas).toEqual(["listar"]);
  });

  test("sem recurso para o item: gera e seleciona", async () => {
    const { c, chamadas } = cliente({
      listas: [[]],
      gerar: async (id) => ({ ok: true, status: 201, dados: rec(id) }),
    });
    const r = await abrirOuGerar(c, "a");
    expect(r).toEqual({ ok: true, recursos: [rec("a")], selecionado: "rec-a" });
    expect(chamadas).toEqual(["listar", "gerar:a"]);
  });

  test("corrida: se outra chamada gerou antes (recurso_ja_existe), recarrega e abre", async () => {
    const { c, chamadas } = cliente({
      listas: [[], [rec("a")]],
      gerar: async () => ({
        ok: false,
        status: 409,
        erro: { tipo: "recurso_ja_existe", itemId: "a" },
      }),
    });
    const r = await abrirOuGerar(c, "a");
    expect(r).toEqual({ ok: true, recursos: [rec("a")], selecionado: "rec-a" });
    expect(chamadas).toEqual(["listar", "gerar:a", "listar"]);
  });

  test("outros erros são devolvidos", async () => {
    const { c } = cliente({
      listas: [[]],
      gerar: async () => ({ ok: false, status: 404, erro: { tipo: "glosa_nao_encontrada" } }),
    });
    const r = await abrirOuGerar(c, "a");
    expect(r).toEqual({ ok: false, erro: { tipo: "glosa_nao_encontrada" } });
  });
});
