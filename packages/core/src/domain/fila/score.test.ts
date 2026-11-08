import { describe, expect, test } from "bun:test";
import { type EntradaFila, montarFila } from "./score";

const base = (over: Partial<EntradaFila> = {}): EntradaFila => ({
  itemId: "i1",
  codigoGlosa: "1801",
  valorGlosado: 10000,
  diasRestantes: 30,
  prazoRecursoDias: 60,
  historico: { recursos: 8, exitos: 3 },
  reincidencias: 1,
  ...over,
});

const fila = (entradas: EntradaFila[]) => {
  const r = montarFila(entradas);
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor;
};

describe("montarFila", () => {
  test("A1: score segue valor × chance × urgência", () => {
    const [item] = fila([base()]).ativa;
    expect(item?.chance).toBeCloseTo(0.8 * 0.4 * 0.8, 10);
    expect(item?.urgencia).toBeCloseTo(0.55, 10);
    expect(item?.score).toBeCloseTo(1408, 6);
  });

  test("A2: ordena por score decrescente, estável e reprodutível", () => {
    const entradas = [
      base({ itemId: "a", valorGlosado: 1000 }),
      base({ itemId: "b", valorGlosado: 9000 }),
      base({ itemId: "c", valorGlosado: 5000 }),
      base({ itemId: "d", valorGlosado: 5000 }),
    ];
    const ids = (e: EntradaFila[]) => fila(e).ativa.map((x) => x.itemId);
    expect(ids(entradas)).toEqual(["b", "c", "d", "a"]);
    expect(ids([...entradas].reverse())).toEqual(["b", "c", "d", "a"]);
  });

  test("A3: depois do prazo o item expira; no último dia urgência é máxima", () => {
    const r = fila([
      base({ itemId: "vivo", diasRestantes: 0 }),
      base({ itemId: "morto", diasRestantes: -1 }),
    ]);
    expect(r.ativa.map((x) => x.itemId)).toEqual(["vivo"]);
    expect(r.ativa[0]?.urgencia).toBe(1);
    expect(r.expirados.map((x) => x.itemId)).toEqual(["morto"]);
  });

  test("A4: fatores da chance mexem no score na direção esperada", () => {
    const score = (o: Partial<EntradaFila>) => fila([base(o)]).ativa[0]?.score ?? 0;
    expect(score({ codigoGlosa: "1001" })).toBeLessThan(score({ codigoGlosa: "1801" }));
    expect(score({ historico: { recursos: 8, exitos: 7 } })).toBeGreaterThan(
      score({ historico: { recursos: 8, exitos: 1 } }),
    );
    expect(score({ reincidencias: 3 })).toBeLessThan(score({ reincidencias: 0 }));
    expect(fila([base({ codigoGlosa: "9999" })]).ativa[0]?.chance).toBeCloseTo(0.5 * 0.4 * 0.8, 10);
  });

  test("A4: mais urgente (menos dias) pontua mais", () => {
    const s = (d: number) => fila([base({ diasRestantes: d })]).ativa[0]?.score ?? 0;
    expect(s(5)).toBeGreaterThan(s(50));
  });

  test("A5: entrada inválida é erro", () => {
    expect(montarFila([base({ valorGlosado: -1 })])._tag).toBe("erro");
    expect(montarFila([base({ prazoRecursoDias: 0 })])._tag).toBe("erro");
    expect(montarFila([base({ historico: { recursos: 2, exitos: 3 } })])._tag).toBe("erro");
    expect(montarFila([base({ reincidencias: -1 })])._tag).toBe("erro");
    expect(montarFila([base({ valorGlosado: Number.NaN })])._tag).toBe("erro");
    expect(montarFila([base({ diasRestantes: Number.POSITIVE_INFINITY })])._tag).toBe("erro");
  });
});
