import { describe, expect, test } from "bun:test";
import type { FontePublica, RegraRecurso } from "../../contracts";
import { type EntradaChecagens, checagensDoRecurso, reprovadas } from "./checagens";

const fonte: FontePublica = {
  documento: "Manual de teste",
  emissor: "Operadora de teste",
  url: "https://exemplo.test/manual.pdf",
  pagina: 3,
  trecho: "trecho de teste da regra",
};
const regras: RegraRecurso[] = [
  { tipo: "limite_justificativa", texto: "Até 500 caracteres.", valor: 500, fonte },
  { tipo: "max_recursos_por_item", texto: "Até dois recursos.", valor: 2, fonte },
  { tipo: "valor_maximo", texto: "Até o valor glosado.", fonte },
];

const base = (mudancas: Partial<EntradaChecagens> = {}): EntradaChecagens => ({
  diasRestantes: 12,
  glosa: { itemId: "item-1", guiaNumero: "G100", codigoGlosa: "1705", valorGlosado: 9730 },
  recurso: {
    itemId: "item-1",
    guiaNumero: "G100",
    codigoGlosa: "1705",
    valorRecursado: 9730,
    justificativa: "Procedimento autorizado e realizado conforme a guia.",
  },
  recursosAnteriores: 0,
  regras,
  ...mudancas,
});

const achar = (e: EntradaChecagens, id: string) => {
  const c = checagensDoRecurso(e).find((x) => x.id === id);
  if (!c) throw new Error(`checagem ${id} ausente`);
  return c;
};

describe("checagensDoRecurso", () => {
  test("recurso em ordem passa em todas, na ordem da tela", () => {
    const cs = checagensDoRecurso(base());
    expect(cs.map((c) => c.id)).toEqual([
      "prazo",
      "valor",
      "justificativa",
      "chaves",
      "limite_recursos",
    ]);
    expect(reprovadas(cs)).toEqual([]);
    expect(cs.every((c) => c.comoCorrigir === undefined)).toBe(true);
  });

  test("prazo: último dia ainda vale; um dia depois reprova", () => {
    expect(achar(base({ diasRestantes: 0 }), "prazo")).toMatchObject({
      ok: true,
      detalhe: "O prazo vence hoje.",
    });
    expect(achar(base({ diasRestantes: 1 }), "prazo").detalhe).toBe("O prazo vence em 1 dia.");
    const vencido = achar(base({ diasRestantes: -1 }), "prazo");
    expect(vencido.ok).toBe(false);
    expect(vencido.detalhe).toBe("O prazo de recurso venceu há 1 dia.");
    expect(vencido.comoCorrigir).toBeDefined();
  });

  test("valor: recursar mais que o glosado reprova e diz o máximo", () => {
    const e = base();
    const acima = achar({ ...e, recurso: { ...e.recurso, valorRecursado: 9731 } }, "valor");
    expect(acima.ok).toBe(false);
    expect(acima.comoCorrigir).toBe("O valor recursado pode ser no máximo R$ 97,30.");
    expect(acima.fonte).toEqual(fonte);
    expect(achar({ ...e, recurso: { ...e.recurso, valorRecursado: 5000 } }, "valor").ok).toBe(true);
  });

  test("valor: recurso sem valor, zero ou negativo reprova", () => {
    const e = base();
    for (const valorRecursado of [undefined, 0, -10, Number.NaN]) {
      expect(achar({ ...e, recurso: { ...e.recurso, valorRecursado } }, "valor").ok).toBe(false);
    }
  });

  test("justificativa: o limite é o do contrato, com a fonte da regra", () => {
    const e = base();
    const noLimite = achar(
      { ...e, recurso: { ...e.recurso, justificativa: "x".repeat(500) } },
      "justificativa",
    );
    expect(noLimite.ok).toBe(true);
    expect(noLimite.dados).toEqual({ tamanho: 500, limite: 500 });
    expect(noLimite.fonte).toEqual(fonte);

    const longa = achar(
      { ...e, recurso: { ...e.recurso, justificativa: "x".repeat(512) } },
      "justificativa",
    );
    expect(longa.ok).toBe(false);
    expect(longa.comoCorrigir).toContain("12 caracteres");

    const curto: RegraRecurso[] = [
      { tipo: "limite_justificativa", texto: "Até 200.", valor: 200, fonte },
    ];
    const outra = achar(
      { ...e, regras: curto, recurso: { ...e.recurso, justificativa: "x".repeat(201) } },
      "justificativa",
    );
    expect(outra.ok).toBe(false);
    expect(outra.dados).toEqual({ tamanho: 201, limite: 200 });
  });

  test("justificativa: sem número no contrato vale 500, sem atribuir fonte", () => {
    const e = base({ regras: [{ tipo: "limite_justificativa", texto: "Tem limite.", fonte }] });
    const c = achar(
      { ...e, recurso: { ...e.recurso, justificativa: "x".repeat(501) } },
      "justificativa",
    );
    expect(c.ok).toBe(false);
    expect(c.dados?.limite).toBe(500);
    expect(c.fonte).toBeUndefined();
  });

  test("justificativa: vazia ou com quebra de linha reprova", () => {
    const e = base();
    for (const justificativa of ["", "   ", "linha um\nlinha dois", "um\r\ndois"]) {
      expect(achar({ ...e, recurso: { ...e.recurso, justificativa } }, "justificativa").ok).toBe(
        false,
      );
    }
  });

  test("chaves: guia, item ou código diferente do demonstrativo reprova e diz qual", () => {
    const e = base();
    const guia = achar({ ...e, recurso: { ...e.recurso, guiaNumero: "G999" } }, "chaves");
    expect(guia.ok).toBe(false);
    expect(guia.detalhe).toContain("guia G999 no recurso, G100 no demonstrativo");
    const codigo = achar({ ...e, recurso: { ...e.recurso, codigoGlosa: undefined } }, "chaves");
    expect(codigo.ok).toBe(false);
    expect(codigo.detalhe).toContain("código de glosa ausente no recurso");
  });

  test("limite de recursos: o terceiro recurso de um item reprova quando o máximo é dois", () => {
    expect(achar(base({ recursosAnteriores: 1 }), "limite_recursos").ok).toBe(true);
    const terceiro = achar(base({ recursosAnteriores: 2 }), "limite_recursos");
    expect(terceiro.ok).toBe(false);
    expect(terceiro.fonte).toEqual(fonte);
  });

  test("limite de recursos não aparece quando o contrato não declara o número", () => {
    const cs = checagensDoRecurso(base({ regras: [], recursosAnteriores: 9 }));
    expect(cs.map((c) => c.id)).toEqual(["prazo", "valor", "justificativa", "chaves"]);
    expect(reprovadas(cs)).toEqual([]);
  });
});
