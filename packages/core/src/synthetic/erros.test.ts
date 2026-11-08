import { describe, expect, test } from "bun:test";
import { validarContrato } from "../domain/validacao-contrato/validar";
import { injetarErros } from "./erros";
import { gerarDados } from "./gerador";
import { serializarLoteXml } from "./xml-tiss";

const chave = (v: { regra: string; guiaNumero?: string | undefined; campo?: string | undefined }) =>
  `${v.regra}|${v.guiaNumero ?? ""}|${v.campo ?? ""}`;

describe("injetarErros", () => {
  test("A1: determinístico e com as 3 classes", () => {
    const dados = gerarDados(42);
    const a = injetarErros(dados, 42);
    expect(injetarErros(gerarDados(42), 42)).toEqual(a);
    expect(a.length).toBe(dados.lotes.length);
    const classes = new Set(a.map((x) => x.rotulo.esperado));
    expect(classes).toEqual(new Set(["valido", "erro_schema", "violacao_contrato"]));
  });

  test("A2: validarContrato bate com o rótulo em 30 seeds (precisão/recall 100%)", () => {
    for (let seed = 0; seed < 30; seed++) {
      const dados = gerarDados(seed);
      for (const x of injetarErros(dados, seed)) {
        const contrato = dados.contratos.find((c) => c.operadoraId === x.lote.operadoraId);
        if (!contrato) throw new Error("sem contrato");
        const r = validarContrato(x.lote, contrato);
        if (r._tag !== "ok") throw new Error("validarContrato falhou");
        expect(r.valor.map(chave).sort()).toEqual(x.rotulo.violacoes.map(chave).sort());
        if (x.rotulo.esperado === "violacao_contrato") {
          expect(x.rotulo.violacoes.length).toBeGreaterThan(0);
        }
      }
    }
  });

  test("A4: XML de erro de schema difere do limpo; rótulo traz elemento", () => {
    const dados = gerarDados(42);
    for (const x of injetarErros(dados, 42)) {
      const original = dados.lotes.find((l) => l.id === x.lote.id);
      if (!original) throw new Error("lote");
      const limpo = serializarLoteXml(dados, original);
      if (x.rotulo.esperado === "erro_schema") {
        expect(x.xml).not.toBe(limpo);
        expect(x.rotulo.elemento).toBeDefined();
        expect(x.rotulo.mutacao).toBeDefined();
      } else if (x.rotulo.esperado === "valido") {
        expect(x.xml).toBe(limpo);
      }
    }
  });

  test("as 3 mutações de schema e as 2 de contrato ocorrem ao longo de 30 seeds", () => {
    const vistas = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      for (const x of injetarErros(gerarDados(seed), seed)) {
        if (x.rotulo.mutacao) vistas.add(x.rotulo.mutacao);
      }
    }
    expect(vistas).toEqual(
      new Set([
        "remover_campo_obrigatorio",
        "trocar_valor",
        "versao_invalida",
        "prazo_vencido",
        "campo_obrigatorio_ausente",
      ]),
    );
  });
});
