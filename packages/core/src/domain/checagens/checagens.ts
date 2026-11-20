import type { Centavos, FontePublica, RegraRecurso } from "../../contracts";
import { LIMITE_JUSTIFICATIVA, formatarReais } from "../justificativa/justificativa";

export type IdChecagem = "prazo" | "valor" | "justificativa" | "chaves" | "limite_recursos";

/** Resultado de uma conferência do recurso antes do envio. */
export type Checagem = {
  id: IdChecagem;
  ok: boolean;
  detalhe: string;
  /** Só quando falha: o que a faturista pode fazer. */
  comoCorrigir?: string;
  /** Regra da operadora que a checagem aplica, quando o contrato a declara. */
  fonte?: FontePublica;
  dados?: Record<string, number>;
};

export type EntradaChecagens = {
  /** Dias até o fim do prazo de recurso; negativo = vencido. */
  diasRestantes: number;
  /** A glosa como está registrada a partir do demonstrativo da operadora. */
  glosa: { itemId: string; guiaNumero: string; codigoGlosa: string; valorGlosado: Centavos };
  /** O que o recurso declara (lido dos fatos e do texto que ele carrega). */
  recurso: {
    itemId?: string | undefined;
    guiaNumero?: string | undefined;
    codigoGlosa?: string | undefined;
    valorRecursado?: Centavos | undefined;
    justificativa: string;
  };
  /** Recursos do mesmo item que já foram enviados à operadora antes deste. */
  recursosAnteriores: number;
  /** Regras do recurso declaradas no contrato com a operadora. */
  regras: readonly RegraRecurso[];
};

const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

function prazo(e: EntradaChecagens): Checagem {
  if (e.diasRestantes < 0) {
    return {
      id: "prazo",
      ok: false,
      detalhe: `O prazo de recurso venceu há ${dias(-e.diasRestantes)}.`,
      comoCorrigir: "Prazo vencido não tem correção: a operadora não aceita recurso fora do prazo.",
      dados: { diasRestantes: e.diasRestantes },
    };
  }
  return {
    id: "prazo",
    ok: true,
    detalhe:
      e.diasRestantes === 0 ? "O prazo vence hoje." : `O prazo vence em ${dias(e.diasRestantes)}.`,
    dados: { diasRestantes: e.diasRestantes },
  };
}

function valor(e: EntradaChecagens): Checagem {
  const regra = e.regras.find((r) => r.tipo === "valor_maximo");
  const fonte = regra ? { fonte: regra.fonte } : {};
  const glosado = e.glosa.valorGlosado;
  const recursado = e.recurso.valorRecursado;
  if (recursado === undefined || !Number.isFinite(recursado) || recursado <= 0) {
    return {
      id: "valor",
      ok: false,
      detalhe: "O recurso não informa o valor recursado.",
      comoCorrigir: "Gere o recurso de novo a partir da glosa do demonstrativo.",
      ...fonte,
      dados: { valorGlosado: glosado },
    };
  }
  const dados = { valorRecursado: recursado, valorGlosado: glosado };
  if (recursado > glosado) {
    return {
      id: "valor",
      ok: false,
      detalhe: `O recurso pede ${formatarReais(recursado)}, mais que os ${formatarReais(glosado)} glosados.`,
      comoCorrigir: `O valor recursado pode ser no máximo ${formatarReais(glosado)}.`,
      ...fonte,
      dados,
    };
  }
  return {
    id: "valor",
    ok: true,
    detalhe:
      recursado === glosado
        ? `O recurso pede ${formatarReais(recursado)}, o valor glosado.`
        : `O recurso pede ${formatarReais(recursado)} dos ${formatarReais(glosado)} glosados.`,
    ...fonte,
    dados,
  };
}

function justificativa(e: EntradaChecagens): Checagem {
  // Sem número no contrato vale o limite lido no único manual que o publica.
  const regra = e.regras.find((r) => r.tipo === "limite_justificativa" && r.valor !== undefined);
  const limite = regra?.valor ?? LIMITE_JUSTIFICATIVA;
  const fonte = regra ? { fonte: regra.fonte } : {};
  const texto = e.recurso.justificativa;
  const dados = { tamanho: texto.length, limite };
  const falha = (detalhe: string, comoCorrigir: string): Checagem => ({
    id: "justificativa",
    ok: false,
    detalhe,
    comoCorrigir,
    ...fonte,
    dados,
  });
  if (texto.trim() === "") {
    return falha("O recurso está sem justificativa.", "Escreva a justificativa do recurso.");
  }
  if (/[\r\n]/.test(texto)) {
    return falha(
      "A justificativa tem quebra de linha.",
      "Deixe a justificativa em um parágrafo só, sem quebra de linha.",
    );
  }
  if (texto.length > limite) {
    return falha(
      `A justificativa tem ${texto.length} caracteres, para o limite de ${limite}.`,
      `Encurte o texto em ${texto.length - limite} caracteres, mantendo as fontes citadas.`,
    );
  }
  return {
    id: "justificativa",
    ok: true,
    detalhe: `A justificativa tem ${texto.length} de ${limite} caracteres, em um parágrafo.`,
    ...fonte,
    dados,
  };
}

function chaves(e: EntradaChecagens): Checagem {
  const pares: [string, string | undefined, string][] = [
    ["guia", e.recurso.guiaNumero, e.glosa.guiaNumero],
    ["item", e.recurso.itemId, e.glosa.itemId],
    ["código de glosa", e.recurso.codigoGlosa, e.glosa.codigoGlosa],
  ];
  const divergentes = pares.filter(
    ([, noRecurso, noDemonstrativo]) => noRecurso !== noDemonstrativo,
  );
  if (divergentes.length === 0) {
    return {
      id: "chaves",
      ok: true,
      detalhe: "Guia, item e código de glosa são os do demonstrativo.",
    };
  }
  return {
    id: "chaves",
    ok: false,
    detalhe: `Não bate com o demonstrativo: ${divergentes
      .map(([nome, noRecurso, noDemonstrativo]) =>
        noRecurso === undefined
          ? `${nome} ausente no recurso`
          : `${nome} ${noRecurso} no recurso, ${noDemonstrativo} no demonstrativo`,
      )
      .join("; ")}.`,
    comoCorrigir: "Gere o recurso de novo a partir da glosa do demonstrativo.",
  };
}

function limiteRecursos(e: EntradaChecagens): Checagem[] {
  const regra = e.regras.find((r) => r.tipo === "max_recursos_por_item" && r.valor !== undefined);
  if (regra?.valor === undefined) return [];
  const maximo = regra.valor;
  const este = e.recursosAnteriores + 1;
  const dados = { recursosAnteriores: e.recursosAnteriores, maximo };
  if (este > maximo) {
    return [
      {
        id: "limite_recursos",
        ok: false,
        detalhe: `Este item já teve ${e.recursosAnteriores} recursos, o máximo do contrato (${maximo}).`,
        comoCorrigir: "O limite de recursos do contrato não tem correção para este item.",
        fonte: regra.fonte,
        dados,
      },
    ];
  }
  return [
    {
      id: "limite_recursos",
      ok: true,
      detalhe: `Este é o ${este}º recurso do item; o contrato aceita até ${maximo}.`,
      fonte: regra.fonte,
      dados,
    },
  ];
}

/**
 * Conferências do recurso antes do envio, na ordem em que a tela mostra. O limite de
 * recursos só entra quando o contrato declara o número. Função pura: quem chama lê o
 * relógio, o demonstrativo e o contrato.
 */
export function checagensDoRecurso(e: EntradaChecagens): Checagem[] {
  return [prazo(e), valor(e), justificativa(e), chaves(e), ...limiteRecursos(e)];
}

export const reprovadas = (checagens: readonly Checagem[]) => checagens.filter((c) => !c.ok);
