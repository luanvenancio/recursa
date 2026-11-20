import { describe, expect, test } from "bun:test";
import {
  CORTE_PADRAO,
  JANELA_URGENTE_DIAS,
  recomendar,
  resumirFila,
  retornoEsperado,
} from "./recomendacao";

describe("recomendação vale / não compensa", () => {
  test("retorno esperado é valor × chance, arredondado para centavos", () => {
    expect(retornoEsperado(10000, 0.6)).toBe(6000);
    expect(retornoEsperado(3333, 0.5)).toBe(1667);
    expect(retornoEsperado(0, 0.9)).toBe(0);
  });

  test("no corte exato vale; um centavo abaixo não compensa", () => {
    expect(recomendar(8000, 8000)).toBe("vale");
    expect(recomendar(7999, 8000)).toBe("nao_compensa");
  });

  test("corte zero recomenda tudo", () => {
    expect(recomendar(0, 0)).toBe("vale");
  });
});

describe("resumirFila", () => {
  const ativa = [
    { valorGlosado: 50000, chance: 0.5, diasRestantes: 3 }, // retorno 25000: vale, urgente
    { valorGlosado: 20000, chance: 0.4, diasRestantes: 7 }, // retorno 8000: vale (no corte), urgente
    { valorGlosado: 10000, chance: 0.3, diasRestantes: 8 }, // retorno 3000: não compensa
    { valorGlosado: 4000, chance: 0.8, diasRestantes: 0 }, // retorno 3200: não compensa, urgente
  ];

  test("separa os grupos pelo corte padrão e soma valor e retorno de cada um", () => {
    const r = resumirFila(ativa);
    expect(r.corte).toBe(CORTE_PADRAO);
    expect(r.vale).toEqual({ itens: 2, valor: 70000, retornoEsperado: 33000 });
    expect(r.naoCompensa).toEqual({ itens: 2, valor: 14000, retornoEsperado: 6200 });
    expect(r.estimativa).toBe(33000);
  });

  test("vencendo conta o que acaba dentro da janela, inclusive o que não compensa", () => {
    const r = resumirFila(ativa);
    expect(r.janelaDias).toBe(JANELA_URGENTE_DIAS);
    expect(r.vencendo).toEqual({ itens: 3, valor: 74000 });
  });

  test("mudar o corte muda os grupos, sem mudar o que vence", () => {
    const r = resumirFila(ativa, 3100);
    expect(r.vale.itens).toBe(3);
    expect(r.naoCompensa).toEqual({ itens: 1, valor: 10000, retornoEsperado: 3000 });
    expect(r.vencendo).toEqual(resumirFila(ativa).vencendo);
  });

  test("os dois grupos somam a fila inteira", () => {
    for (const corte of [0, 3000, 8000, 1_000_000]) {
      const r = resumirFila(ativa, corte);
      expect(r.vale.itens + r.naoCompensa.itens).toBe(ativa.length);
      expect(r.vale.valor + r.naoCompensa.valor).toBe(84000);
    }
  });

  test("fila vazia dá tudo zero", () => {
    const r = resumirFila([]);
    expect(r.vencendo).toEqual({ itens: 0, valor: 0 });
    expect(r.vale).toEqual({ itens: 0, valor: 0, retornoEsperado: 0 });
    expect(r.estimativa).toBe(0);
  });
});
