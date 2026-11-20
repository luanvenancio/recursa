import { describe, expect, test } from "bun:test";
import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

type Item = {
  itemId: string;
  valorGlosado: number;
  chance: number;
  diasRestantes: number;
  retornoEsperado: number;
  recomendacao: "vale" | "nao_compensa";
};
type Grupo = { itens: number; valor: number; retornoEsperado: number };
type Fila = {
  ativa: Item[];
  expirados: Item[];
  resumo: {
    corte: number;
    janelaDias: number;
    vencendo: { itens: number; valor: number };
    vale: Grupo;
    naoCompensa: Grupo;
    estimativa: number;
  };
};

const fila = async (app: ReturnType<typeof criarApp>, query = "") =>
  (await (await app.request(`/fila${query}`)).json()) as Fila;

describe("GET /fila com recomendação", () => {
  test("cada item traz retorno esperado e recomendação coerentes com o corte padrão", async () => {
    const f = await fila(criarApp(await criarDepsDemo(42)));
    expect(f.resumo.corte).toBe(8000);
    expect(f.ativa.length).toBeGreaterThan(0);
    for (const i of f.ativa) {
      expect(i.retornoEsperado).toBe(Math.round(i.valorGlosado * i.chance));
      expect(i.recomendacao).toBe(i.retornoEsperado >= 8000 ? "vale" : "nao_compensa");
    }
    // A demo precisa mostrar os dois grupos, senão a separação não aparece na tela.
    expect(f.resumo.vale.itens).toBeGreaterThan(0);
    expect(f.resumo.naoCompensa.itens).toBeGreaterThan(0);
  }, 60_000);

  test("o resumo bate com a soma dos itens da fila ativa", async () => {
    const f = await fila(criarApp(await criarDepsDemo(42)));
    const soma = (itens: Item[], campo: "valorGlosado" | "retornoEsperado") =>
      itens.reduce((s, i) => s + i[campo], 0);
    const vale = f.ativa.filter((i) => i.recomendacao === "vale");
    const nao = f.ativa.filter((i) => i.recomendacao === "nao_compensa");
    expect(f.resumo.vale).toEqual({
      itens: vale.length,
      valor: soma(vale, "valorGlosado"),
      retornoEsperado: soma(vale, "retornoEsperado"),
    });
    expect(f.resumo.naoCompensa.itens).toBe(nao.length);
    expect(f.resumo.estimativa).toBe(soma(vale, "retornoEsperado"));
    const urgentes = f.ativa.filter((i) => i.diasRestantes <= f.resumo.janelaDias);
    expect(f.resumo.vencendo).toEqual({
      itens: urgentes.length,
      valor: soma(urgentes, "valorGlosado"),
    });
    expect(f.resumo.vencendo.itens).toBeGreaterThan(0);
  }, 60_000);

  test("?corte muda a recomendação sem mudar a ordem da fila", async () => {
    const app = criarApp(await criarDepsDemo(42));
    const padrao = await fila(app);
    const tudo = await fila(app, "?corte=0");
    expect(tudo.resumo.corte).toBe(0);
    expect(tudo.resumo.naoCompensa.itens).toBe(0);
    expect(tudo.ativa.every((i) => i.recomendacao === "vale")).toBe(true);
    expect(tudo.ativa.map((i) => i.itemId)).toEqual(padrao.ativa.map((i) => i.itemId));
    const nada = await fila(app, "?corte=100000000");
    expect(nada.resumo.vale.itens).toBe(0);
    expect(nada.resumo.estimativa).toBe(0);
  }, 60_000);

  test("corte inválido responde 400", async () => {
    const app = criarApp(await criarDepsDemo(42));
    for (const q of ["?corte=abc", "?corte=-1", "?corte=1.5", "?corte=100000001"]) {
      const r = await app.request(`/fila${q}`);
      expect(r.status).toBe(400);
      expect(((await r.json()) as { erro: { tipo: string } }).erro.tipo).toBe("corte_invalido");
    }
  }, 60_000);
});
