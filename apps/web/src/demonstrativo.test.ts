/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { lerDemonstrativo } from "./demonstrativo";

describe("lerDemonstrativo", () => {
  test("A1: aceita array válido, vazio e sem codigoGlosa", () => {
    const r = lerDemonstrativo(
      JSON.stringify([
        { guiaNumero: "G1", codigoProcedimento: "P1", valorPago: 10000 },
        { guiaNumero: "G1", codigoProcedimento: "P2", valorPago: 0, codigoGlosa: "1801" },
      ]),
    );
    expect(r).toEqual({
      ok: true,
      itens: [
        { guiaNumero: "G1", codigoProcedimento: "P1", valorPago: 10000 },
        { guiaNumero: "G1", codigoProcedimento: "P2", valorPago: 0, codigoGlosa: "1801" },
      ],
    });
    expect(lerDemonstrativo("[]")).toEqual({ ok: true, itens: [] });
  });

  test("A1: rejeita com mensagem em português que cita a posição", () => {
    const msg = (t: string) => {
      const r = lerDemonstrativo(t);
      return r.ok ? "ok" : r.mensagem;
    };
    expect(msg("{nao e json")).toContain("JSON");
    expect(msg('{"a":1}')).toContain("lista");
    expect(msg('"texto"')).toContain("lista");
    const item = { guiaNumero: "G", codigoProcedimento: "P", valorPago: 1 };
    expect(msg(JSON.stringify([item, { codigoProcedimento: "P", valorPago: 1 }]))).toContain(
      "item 2",
    );
    expect(msg(JSON.stringify([{ ...item, valorPago: -1 }]))).toContain("item 1");
    expect(msg(JSON.stringify([{ ...item, valorPago: 1.5 }]))).toContain("valorPago");
    expect(msg(JSON.stringify([{ ...item, valorPago: "10" }]))).toContain("valorPago");
    expect(msg(JSON.stringify([{ ...item, codigoGlosa: 5 }]))).toContain("codigoGlosa");
    expect(msg("[null]")).toContain("item 1");
  });
});
