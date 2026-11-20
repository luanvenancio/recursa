/**
 * Testes de propriedade: em vez de exemplos escritos à mão, o fast-check gera milhares de
 * entradas e confere invariantes do dinheiro e da citação. Seed fixa: falha é reproduzível.
 */
import { describe, expect, test } from "bun:test";
import fc from "fast-check";
import { criarLlmFake } from "./adapters/fake/llm/llm-fake";
import { criarPaymentFake } from "./adapters/fake/payment-fake";
import type { Contrato, Glosa, Guia, ItemDemonstrativo, ItemFaturado, Lote } from "./contracts";
import { conciliar } from "./domain/conciliacao/conciliar";
import { montarFatos } from "./domain/fatos-recurso/montar-fatos";
import { validarJustificativa } from "./domain/justificativa/justificativa";
import { recursoLlmSaidaSchema } from "./ports";

const CONFIG = { seed: 20261120, numRuns: 1000 };
const centavos = fc.integer({ min: 1, max: 10_000_000 });
const codigoGlosa = fc.constantFrom("1801", "1705", "1301", "1001", "9999");

describe("propriedade: conciliação", () => {
  const cenario = fc
    .array(
      fc.record({
        faturado: centavos,
        // undefined: item ausente do demonstrativo; senão, fração paga (0 a 120%).
        pago: fc.option(fc.integer({ min: 0, max: 120 }), { nil: undefined }),
        codigo: codigoGlosa,
      }),
      { minLength: 1, maxLength: 30 },
    )
    .map((linhas) => {
      const itens: ItemFaturado[] = linhas.map((l, i) => ({
        id: `i${i}`,
        guiaNumero: "G1",
        codigoProcedimento: `P${i}`,
        valorFaturado: l.faturado,
      }));
      const demonstrativo: ItemDemonstrativo[] = linhas.flatMap((l, i) =>
        l.pago === undefined
          ? []
          : [
              {
                guiaNumero: "G1",
                codigoProcedimento: `P${i}`,
                valorPago: Math.floor((l.faturado * l.pago) / 100),
                codigoGlosa: l.codigo,
              },
            ],
      );
      const lote: Lote = {
        id: "l1",
        clinicaId: "c1",
        operadoraId: "o1",
        competencia: "2026-10",
        dataEnvio: "2026-11-01",
        guias: [{ numero: "G1", itens }],
      };
      return { lote, demonstrativo, n: itens.length };
    });

  test("todo item cai em exatamente uma categoria e o dinheiro fecha", () => {
    fc.assert(
      fc.property(cenario, ({ lote, demonstrativo, n }) => {
        const r = conciliar(lote, demonstrativo);
        if (r._tag !== "ok") return false;
        expect(r.valor).toHaveLength(n);
        for (const it of r.valor) {
          expect(it.valorGlosado).toBeGreaterThanOrEqual(0);
          if (it.categoria === "nao_encontrado") {
            expect(it.valorPago + it.valorGlosado).toBe(0);
          } else if (it.categoria === "pago_integral") {
            expect(it.valorGlosado).toBe(0);
            expect(it.valorPago).toBeGreaterThanOrEqual(it.valorFaturado);
          } else {
            expect(it.valorPago + it.valorGlosado).toBe(it.valorFaturado);
            expect(it.codigoGlosa).toBeDefined();
            expect(it.categoria === "glosado_integral").toBe(it.valorPago === 0);
          }
        }
        return true;
      }),
      CONFIG,
    );
  });

  test("a ordem do demonstrativo não muda o resultado", () => {
    fc.assert(
      fc.property(cenario, ({ lote, demonstrativo }) => {
        expect(conciliar(lote, [...demonstrativo].reverse())).toEqual(
          conciliar(lote, demonstrativo),
        );
      }),
      CONFIG,
    );
  });
});

describe("propriedade: citação", () => {
  const entrada = fc.record({
    faturado: centavos,
    fracao: fc.integer({ min: 1, max: 100 }),
    codigo: codigoGlosa,
  });
  const conjunto = ({
    faturado,
    fracao,
    codigo,
  }: { faturado: number; fracao: number; codigo: string }) => {
    const item: ItemFaturado = {
      id: "i1",
      guiaNumero: "G1",
      codigoProcedimento: "P1",
      valorFaturado: faturado,
    };
    const guia: Guia = { numero: "G1", itens: [item] };
    const lote: Lote = {
      id: "l1",
      clinicaId: "c1",
      operadoraId: "o1",
      competencia: "2026-10",
      dataEnvio: "2026-11-01",
      guias: [guia],
    };
    const glosa: Glosa = {
      itemId: "i1",
      guiaNumero: "G1",
      codigoGlosa: codigo,
      valorGlosado: Math.max(1, Math.floor((faturado * fracao) / 100)),
    };
    const contrato: Contrato = {
      clinicaId: "c1",
      operadoraId: "o1",
      prazoEnvioDias: 30,
      prazoRecursoDias: 60,
      taxaExito: 0.2,
      camposObrigatorios: [],
      clausulas: [{ id: "geral", texto: "Recurso em até 60 dias." }],
    };
    const r = montarFatos({ lote, guia, item, glosa, contrato, violacoes: [] });
    if (r._tag !== "ok") throw new Error("fatos inválidos");
    return { glosa, fatos: r.valor.fatos };
  };

  test("o que o template redige sempre passa na validação do domínio", async () => {
    const llm = criarLlmFake();
    await fc.assert(
      fc.asyncProperty(entrada, async (e) => {
        const { glosa, fatos } = conjunto(e);
        const saida = recursoLlmSaidaSchema.parse(await llm.redigirRecurso({ glosa, fatos }));
        expect(validarJustificativa(saida.justificativa, fatos)._tag).toBe("ok");
      }),
      { ...CONFIG, numRuns: 300 },
    );
  });

  test("referência a fonte que o domínio não montou é sempre recusada", () => {
    fc.assert(
      fc.property(
        entrada,
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        (e, id, texto) => {
          const { fatos } = conjunto(e);
          fc.pre(!fatos.some((f) => f.id === id));
          const r = validarJustificativa(
            [
              { tipo: "texto", texto: "Prezados, " },
              { tipo: "ref", fonteId: fatos[0]?.id ?? "", texto: "G1" },
              { tipo: "ref", fonteId: id, texto },
            ],
            fatos,
          );
          expect(r._tag).toBe("erro");
        },
      ),
      CONFIG,
    );
  });

  test("valor em reais diferente do fato é sempre recusado", () => {
    fc.assert(
      fc.property(entrada, fc.integer({ min: 1, max: 1_000_000 }), (e, delta) => {
        const { glosa, fatos } = conjunto(e);
        const errado = (glosa.valorGlosado + delta) / 100;
        const texto = `R$ ${errado.toFixed(2).replace(".", ",")}`;
        const r = validarJustificativa(
          [{ tipo: "ref", fonteId: `fato:glosa:${glosa.itemId}`, texto }],
          fatos,
        );
        // Só aceita se o texto coincidir com outro valor do mesmo fato (faturado ou pago).
        const outros = Object.values(fatos.find((f) => f.id === "fato:glosa:i1")?.dados ?? {});
        if (r._tag === "ok")
          expect(outros.some((v) => typeof v === "number" && v === Math.round(errado * 100))).toBe(
            true,
          );
      }),
      CONFIG,
    );
  });
});

describe("propriedade: taxa de êxito", () => {
  test("taxa = valorPago × taxa do contrato, entre 0 e o valor pago", async () => {
    const payment = criarPaymentFake();
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        async (valorPago, taxaExito) => {
          const r = await payment.registrarTaxaExito({ recursoId: "r", valorPago, taxaExito });
          expect(r.taxaRegistrada).toBe(Math.round(valorPago * taxaExito));
          expect(r.taxaRegistrada).toBeGreaterThanOrEqual(0);
          expect(r.taxaRegistrada).toBeLessThanOrEqual(valorPago);
          expect(r.taxaExito).toBe(taxaExito);
        },
      ),
      CONFIG,
    );
  });
});
