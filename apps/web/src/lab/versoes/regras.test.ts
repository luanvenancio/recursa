/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { ItemFila } from "../../api";
import {
  CORTE_PADRAO,
  agrupar,
  checarRecurso,
  estimativa,
  falhas,
  origemDaFonte,
  procedimentoDe,
  provasDe,
  recomendar,
  retornoEsperado,
  urgentes,
  vencendo,
} from "./regras";

const item = (valorGlosado: number, chance: number, diasRestantes: number): ItemFila => ({
  itemId: `i-${valorGlosado}-${diasRestantes}`,
  loteId: "l",
  operadoraId: "op-alfa",
  guiaNumero: "G-1",
  codigoGlosa: "1801",
  valorGlosado,
  chance,
  urgencia: 0.5,
  score: 1,
  diasRestantes,
  taxaExito: 0.2,
  retornoEsperado: 0,
  recomendacao: "vale",
});

describe("recomendação", () => {
  test("R1: retorno esperado = valor × chance, arredondado em centavos", () => {
    expect(retornoEsperado(item(10_001, 0.5, 3))).toBe(5001);
  });

  test("R2: no corte exato vale recorrer; abaixo, não compensa", () => {
    expect(recomendar(item(CORTE_PADRAO * 2, 0.5, 3), CORTE_PADRAO)).toBe("vale");
    expect(recomendar(item(CORTE_PADRAO * 2 - 2, 0.5, 3), CORTE_PADRAO)).toBe("nao_compensa");
  });

  test("R3: agrupar separa sem perder nem duplicar itens e mantém a ordem", () => {
    const a = item(CORTE_PADRAO * 4, 0.5, 3);
    const b = item(1400, 0.09, 9);
    const c = item(CORTE_PADRAO * 5, 0.6, 12);
    const g = agrupar([a, b, c], CORTE_PADRAO);
    expect(g.vale).toEqual([a, c]);
    expect(g.naoCompensa).toEqual([b]);
  });
});

describe("título do topo", () => {
  test("T1: vencendo soma só o que vence dentro da janela (inclusive o limite)", () => {
    const v = vencendo([item(1000, 0.5, 0), item(2000, 0.5, 7), item(4000, 0.5, 8)]);
    expect(v).toEqual({ itens: 2, valor: 3000 });
  });

  test("T2: sem glosas na janela, zero itens e zero reais", () => {
    expect(vencendo([item(1000, 0.5, 20)])).toEqual({ itens: 0, valor: 0 });
  });

  test("T3: estimativa soma valor × chance de toda a fila", () => {
    expect(estimativa([item(1000, 0.5, 3), item(2000, 0.25, 9)])).toBe(1000);
  });

  test("T4: urgentes soma só as que valem na janela; o prazo é o da mais próxima", () => {
    const a = item(CORTE_PADRAO * 4, 0.5, 5); // vale, primeira na ordem da fila
    const b = item(CORTE_PADRAO * 3, 0.5, 1); // vale, a mais próxima
    const c = item(1000, 0.5, 0); // vence hoje, mas não compensa
    const d = item(CORTE_PADRAO * 6, 0.5, 8); // vale, fora da janela
    expect(urgentes([a, b, c, d], CORTE_PADRAO)).toEqual({
      valor: CORTE_PADRAO * 7,
      dias: 1,
      primeira: a,
    });
  });

  test("T5: nenhuma que valha dentro da janela, sem urgência", () => {
    expect(urgentes([item(1000, 0.5, 0), item(CORTE_PADRAO * 4, 0.5, 9)], CORTE_PADRAO)).toBeNull();
  });
});

describe("checarRecurso", () => {
  const recurso = {
    afirmacoes: [{ texto: "curta", fontes: [{ tipo: "fato" as const, id: "fato:guia:1" }] }],
    fatos: [
      { tipo: "fato" as const, id: "fato:guia:1", descricao: "guia" },
      { tipo: "fato" as const, id: "fato:item:1", descricao: "item" },
    ],
  };

  test("C1: recurso íntegro passa em todas as checagens", () => {
    const cs = checarRecurso(item(1000, 0.5, 3), recurso, { justificativaLonga: false });
    expect(falhas(cs)).toEqual([]);
  });

  test("C2: justificativa simulada como longa reprova só a justificativa", () => {
    const cs = checarRecurso(item(1000, 0.5, 3), recurso, { justificativaLonga: true });
    expect(falhas(cs).map((c) => c.id)).toEqual(["justificativa"]);
  });

  test("C3: prazo vencido reprova o prazo; sem item entre os fatos reprova as chaves", () => {
    const semItem = { ...recurso, fatos: recurso.fatos.slice(0, 1) };
    const cs = checarRecurso(item(1000, 0.5, -1), semItem, { justificativaLonga: false });
    expect(falhas(cs).map((c) => c.id)).toEqual(["prazo", "chaves"]);
  });

  test("C4: as checagens sem regra no domínio vêm marcadas como simuladas", () => {
    const cs = checarRecurso(item(1000, 0.5, 3), recurso, { justificativaLonga: false });
    expect(cs.filter((c) => c.simulada).map((c) => c.id)).toEqual(["valor", "limite"]);
  });
});

describe("revisão do recurso", () => {
  test("V1: a origem da fonte usa palavras de quem fatura", () => {
    expect(origemDaFonte({ tipo: "fato", id: "fato:glosa:i1" })).toBe("Demonstrativo");
    expect(origemDaFonte({ tipo: "fato", id: "fato:guia:G1" })).toBe("Lote faturado");
    expect(origemDaFonte({ tipo: "regra", id: "regra:x" })).toBe("Regra do contrato");
    expect(origemDaFonte({ tipo: "clausula", id: "clausula:c1" })).toBe("Contrato");
  });

  test("V3: provas por motivo, com texto genérico para motivo desconhecido", () => {
    expect(provasDe("1801")[0]).toContain("autorização prévia");
    expect(provasDe("9999")).toEqual(["Os documentos que sustentam o recurso"]);
  });

  test("V4: procedimento vem da descrição do fato do item", () => {
    expect(
      procedimentoDe([{ id: "fato:item:i1", descricao: "Item i1 (procedimento 50001012)" }]),
    ).toBe("50001012");
    expect(procedimentoDe([{ id: "fato:guia:G1", descricao: "Guia G1" }])).toBeUndefined();
  });
});
