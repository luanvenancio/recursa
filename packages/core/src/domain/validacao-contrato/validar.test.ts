import { describe, expect, test } from "bun:test";
import type { Contrato, Guia, Lote } from "../../contracts";
import { validarContrato } from "./validar";

const contrato: Contrato = {
  clinicaId: "c1",
  operadoraId: "o1",
  prazoEnvioDias: 30,
  prazoRecursoDias: 60,
  taxaExito: 0.2,
  camposObrigatorios: ["numeroCarteira", "registroANS"],
  clausulas: [],
};

const guia = (numero: string, campos?: Record<string, string>): Guia => ({
  numero,
  itens: [],
  ...(campos ? { campos } : {}),
});

const lote = (over: Partial<Lote> = {}): Lote => ({
  id: "l1",
  clinicaId: "c1",
  operadoraId: "o1",
  competencia: "2026-10",
  dataEnvio: "2026-11-30",
  guias: [guia("G1", { numeroCarteira: "SINT-1", registroANS: "999901" })],
  ...over,
});

const violacoes = (l: Lote, c: Contrato = contrato) => {
  const r = validarContrato(l, c);
  if (r._tag !== "ok") throw new Error("esperava ok");
  return r.valor;
};

describe("validarContrato", () => {
  test("A1: no limite do prazo não viola; um dia depois viola", () => {
    expect(violacoes(lote({ dataEnvio: "2026-11-30" }))).toEqual([]);
    const v = violacoes(lote({ dataEnvio: "2026-12-01" }));
    expect(v.length).toBe(1);
    expect(v[0]?.regra).toBe("prazo_envio");
    expect(v[0]?.guiaNumero).toBeUndefined();
  });

  test("A1: fevereiro bissexto (2028) termina no dia 29", () => {
    const c = { ...contrato, prazoEnvioDias: 1 };
    expect(violacoes(lote({ competencia: "2028-02", dataEnvio: "2028-03-01" }), c)).toEqual([]);
    expect(violacoes(lote({ competencia: "2028-02", dataEnvio: "2028-03-02" }), c).length).toBe(1);
    expect(violacoes(lote({ competencia: "2027-02", dataEnvio: "2027-03-01" }), c)).toEqual([]);
    expect(violacoes(lote({ competencia: "2027-02", dataEnvio: "2027-03-02" }), c).length).toBe(1);
  });

  test("A2: campo ausente ou vazio viola; preenchido não", () => {
    const v = violacoes(
      lote({
        guias: [
          guia("G1", { numeroCarteira: "SINT-1", registroANS: "  " }),
          guia("G2", { numeroCarteira: "SINT-2", registroANS: "999901" }),
          guia("G3"),
        ],
      }),
    );
    expect(v.map((x) => [x.regra, x.guiaNumero, x.campo])).toEqual([
      ["campo_obrigatorio", "G1", "registroANS"],
      ["campo_obrigatorio", "G3", "numeroCarteira"],
      ["campo_obrigatorio", "G3", "registroANS"],
    ]);
  });

  test("A3: prazo vem antes dos campos e lote conforme dá lista vazia", () => {
    const v = violacoes(lote({ dataEnvio: "2027-01-01", guias: [guia("G1")] }));
    expect(v[0]?.regra).toBe("prazo_envio");
    expect(v.length).toBe(3);
    expect(violacoes(lote())).toEqual([]);
  });

  test("A2: nome de campo que coincide com chave de protótipo não lança", () => {
    const c = { ...contrato, camposObrigatorios: ["constructor", "toString"] };
    const v = violacoes(lote({ guias: [guia("G1", { outro: "x" })] }), c);
    expect(v.map((x) => x.campo)).toEqual(["constructor", "toString"]);
  });

  test("A4: entrada malformada é erro", () => {
    expect(validarContrato(lote({ clinicaId: "outra" }), contrato)._tag).toBe("erro");
    expect(validarContrato(lote({ operadoraId: "outra" }), contrato)._tag).toBe("erro");
    expect(validarContrato(lote({ dataEnvio: "2026-02-30" }), contrato)._tag).toBe("erro");
    expect(validarContrato(lote({ competencia: "2026-13" }), contrato)._tag).toBe("erro");
  });
});
