import { describe, expect, test } from "bun:test";
import type { Glosa } from "../../../contracts";
import { criarOperadoraFake } from "./operadora-fake";

const glosa = (codigoGlosa: string, valorGlosado = 10000): Glosa => ({
  itemId: "i1",
  guiaNumero: "G1",
  codigoGlosa,
  valorGlosado,
});

const decidir = (seed: number, id: string, g: Glosa) =>
  criarOperadoraFake({ seed }).decidirRecurso({ recursoId: id, glosa: g });

describe("OperadoraPort fake", () => {
  test("A1: determinístico por seed e entrada; seeds diferentes divergem", async () => {
    const g = glosa("1801");
    expect(await decidir(1, "r1", g)).toEqual(await decidir(1, "r1", g));
    const ids = Array.from({ length: 200 }, (_, i) => `r${i}`);
    const a = await Promise.all(ids.map((id) => decidir(1, id, g)));
    const b = await Promise.all(ids.map((id) => decidir(2, id, g)));
    expect(a).not.toEqual(b);
  });

  test("A2: negado zera valorPago; pago respeita (0, valorGlosado]", async () => {
    for (const codigo of ["1801", "1705", "1001", "9999"]) {
      for (let i = 0; i < 100; i++) {
        const d = await decidir(7, `r${i}`, glosa(codigo));
        if (d.resultado === "negado") expect(d.valorPago).toBe(0);
        else {
          expect(d.valorPago).toBeGreaterThan(0);
          expect(d.valorPago).toBeLessThanOrEqual(10000);
        }
      }
    }
    expect((await decidir(7, "r1", glosa("1801", 0))).resultado).toBe("negado");
    expect(await decidir(7, "r1", glosa("1801", Number.NaN))).toEqual({
      resultado: "negado",
      valorPago: 0,
    });
  });

  test("A3: fração parcial de 1705 e padrão para código desconhecido", async () => {
    const pagos1705 = [];
    const pagos9999 = [];
    for (let i = 0; i < 100; i++) {
      const a = await decidir(3, `r${i}`, glosa("1705"));
      if (a.resultado === "pago") pagos1705.push(a.valorPago);
      const b = await decidir(3, `r${i}`, glosa("9999"));
      if (b.resultado === "pago") pagos9999.push(b.valorPago);
    }
    expect(pagos1705.length).toBeGreaterThan(0);
    expect(new Set(pagos1705)).toEqual(new Set([5000]));
    expect(new Set(pagos9999)).toEqual(new Set([10000]));
  });

  test("A4: taxa de pago acompanha a chance do motivo", async () => {
    const taxa = async (codigo: string) => {
      let pagos = 0;
      for (let i = 0; i < 1000; i++) {
        if ((await decidir(11, `r${i}`, glosa(codigo))).resultado === "pago") pagos++;
      }
      return pagos / 1000;
    };
    expect(Math.abs((await taxa("1801")) - 0.8)).toBeLessThan(0.05);
    expect(Math.abs((await taxa("1001")) - 0.2)).toBeLessThan(0.05);
  });
});
