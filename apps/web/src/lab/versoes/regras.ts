import type { ItemFila, Recurso } from "../../api";

/**
 * PROTÓTIPO (/lab/versoes, descartável). Regras que a interface precisa e que o domínio
 * ainda NÃO tem (ver docs/research/problema-foco.md, "Dependências de domínio novas"):
 * recomendação "vale recorrer / não compensa", agregados do título e checagens do recurso.
 * Tudo aqui é provisório e calculado no front só para testar o desenho das telas.
 */

/** Janela do título "R$ X vencem em N dias". */
export const JANELA_URGENTE_DIAS = 7;
/**
 * Corte padrão do retorno esperado (R$ 80, em centavos). Palpite nosso, sem dado brasileiro;
 * calibrado para os dados sintéticos da demo, onde o retorno esperado vai de ~R$ 13 a ~R$ 320.
 */
export const CORTE_PADRAO = 8000;
/** Limite de caracteres da justificativa na operadora lida na pesquisa (Plan-Assiste MPU). */
export const LIMITE_JUSTIFICATIVA = 500;

export const retornoEsperado = (i: Pick<ItemFila, "valorGlosado" | "chance">) =>
  Math.round(i.valorGlosado * i.chance);

export const soma = (xs: readonly Pick<ItemFila, "valorGlosado">[]) =>
  xs.reduce((s, i) => s + i.valorGlosado, 0);

export type Recomendacao = "vale" | "nao_compensa";

export const recomendar = (i: ItemFila, corte: number): Recomendacao =>
  retornoEsperado(i) >= corte ? "vale" : "nao_compensa";

export function agrupar(itens: readonly ItemFila[], corte: number) {
  const vale = itens.filter((i) => recomendar(i, corte) === "vale");
  const naoCompensa = itens.filter((i) => recomendar(i, corte) === "nao_compensa");
  return { vale, naoCompensa };
}

/** Glosas que vencem dentro da janela, para o título do topo. */
export function vencendo(itens: readonly ItemFila[], janela = JANELA_URGENTE_DIAS) {
  const lista = itens.filter((i) => i.diasRestantes <= janela);
  return { itens: lista.length, valor: soma(lista) };
}

/**
 * Urgência do topo: glosas que valem (acima do corte) e vencem na janela. O valor delas, o
 * prazo da mais próxima e a primeira na ordem da fila (onde "Recorrer as urgentes" começa).
 * As abaixo do corte ficam de fora: a tabela já diz que não compensa recorrer.
 */
export function urgentes(
  itens: readonly ItemFila[],
  corte: number,
  janela = JANELA_URGENTE_DIAS,
): { valor: number; dias: number; primeira: ItemFila } | null {
  const lista = agrupar(itens, corte).vale.filter((i) => i.diasRestantes <= janela);
  const primeira = lista[0];
  if (!primeira) return null;
  return { valor: soma(lista), dias: Math.min(...lista.map((i) => i.diasRestantes)), primeira };
}

/** Estimativa de recuperação: soma de valor × chance. Rotulada como estimativa na tela. */
export const estimativa = (itens: readonly ItemFila[]) =>
  itens.reduce((s, i) => s + retornoEsperado(i), 0);

export type Checagem = {
  id: string;
  rotulo: string;
  /** Rótulo curto, para uma barra de checagens que dá para ler de relance. */
  curto: string;
  ok: boolean;
  detalhe: string;
  /** Só quando falha: o que fazer. */
  comoCorrigir?: string;
  /** A regra ainda não existe no domínio; o resultado é de exemplo. */
  simulada?: boolean;
};

type OpcoesChecagem = {
  /** Simula uma justificativa maior que o limite da operadora. */
  justificativaLonga: boolean;
  /** Tamanho da justificativa já editada pela faturista; sem isso, vale o texto original. */
  tamanhoTotal?: number | undefined;
};

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Checagens do recurso antes de enviar. As de prazo, justificativa e chaves usam dados reais
 * do item e do recurso; valor recursado e limite do contrato são de exemplo (`simulada`).
 */
export function checarRecurso(
  item: ItemFila,
  recurso: Pick<Recurso, "afirmacoes" | "fatos">,
  opcoes: OpcoesChecagem,
): Checagem[] {
  const original =
    recurso.afirmacoes.reduce((s, a) => s + a.texto.length, 0) +
    Math.max(0, recurso.afirmacoes.length - 1);
  const atual = opcoes.tamanhoTotal ?? original;
  const tamanho = opcoes.justificativaLonga ? Math.max(atual, 612) : atual;
  const ids = (recurso.fatos ?? []).map((f) => f.id);
  const temChaves =
    ids.some((id) => id.startsWith("fato:guia:")) && ids.some((id) => id.startsWith("fato:item:"));

  return [
    {
      id: "prazo",
      rotulo: "O prazo de recurso ainda vale",
      curto: "Prazo",
      ok: item.diasRestantes >= 0,
      detalhe:
        item.diasRestantes >= 0
          ? `Vence em ${item.diasRestantes} ${item.diasRestantes === 1 ? "dia" : "dias"}.`
          : "O prazo já passou.",
      comoCorrigir: "Prazo vencido não tem correção: a glosa sai da fila ativa.",
    },
    {
      id: "valor",
      rotulo: "O valor recursado não passa do valor glosado",
      curto: "Valor",
      ok: true,
      detalhe: `Recurso de ${reais(item.valorGlosado)}, igual ao glosado no demonstrativo.`,
      simulada: true,
    },
    {
      id: "justificativa",
      rotulo: `A justificativa cabe em ${LIMITE_JUSTIFICATIVA} caracteres`,
      curto: `Texto ${tamanho}/${LIMITE_JUSTIFICATIVA}`,
      ok: tamanho <= LIMITE_JUSTIFICATIVA,
      detalhe: `Justificativa de ${tamanho} caracteres, para o limite de ${LIMITE_JUSTIFICATIVA}.`,
      comoCorrigir:
        "A operadora recusa o XML com justificativa maior que o limite. Encurte o texto para caber, mantendo as fontes citadas.",
    },
    {
      id: "chaves",
      rotulo: "Guia e item batem com o demonstrativo",
      curto: "Guia e item",
      ok: temChaves,
      detalhe: temChaves
        ? "Número da guia e item do procedimento presentes nos fatos do recurso."
        : "Falta a guia ou o item entre os fatos do recurso.",
      comoCorrigir: "Gere o recurso de novo a partir do demonstrativo.",
    },
    {
      id: "limite",
      rotulo: "O contrato ainda aceita recursos desta operadora",
      curto: "Limite do contrato",
      ok: true,
      detalhe: "Dentro do limite de recursos do contrato.",
      simulada: true,
    },
  ];
}

export const falhas = (cs: readonly Checagem[]) => cs.filter((c) => !c.ok);

export type FonteRef = { tipo: "fato" | "regra" | "clausula"; id: string };

/** De onde vem uma fonte, em palavras de quem fatura. */
export function origemDaFonte(f: FonteRef): string {
  if (f.tipo === "regra") return "Regra do contrato";
  if (f.tipo === "clausula") return "Contrato";
  return f.id.startsWith("fato:glosa:") ? "Demonstrativo" : "Lote faturado";
}

/**
 * Provas que a faturista costuma precisar ter em mãos, por motivo de glosa. Os anexos vão
 * por outro canal (PDF), então a Recursa só lista; quem confere é a faturista. SINTÉTICO:
 * o domínio ainda não tem esse mapa.
 */
const PROVAS: Readonly<Record<string, readonly string[]>> = {
  "1801": ["Número ou senha da autorização prévia", "Guia assinada pelo beneficiário"],
  "1705": [
    "Contrato ou aditivo com a quantidade autorizada",
    "Justificativa da quantidade no prontuário",
  ],
  "1301": ["O documento que a operadora diz faltar (guia assinada, laudo ou relatório)"],
  "1001": ["Comprovante de elegibilidade do beneficiário na data do atendimento"],
};

export const provasDe = (codigoGlosa: string): readonly string[] =>
  PROVAS[codigoGlosa] ?? ["Os documentos que sustentam o recurso"];

/** Código do procedimento, lido da descrição do fato do item ("... (procedimento X)"). */
export function procedimentoDe(fatos: readonly { id: string; descricao: string }[]) {
  return fatos
    .find((f) => f.id.startsWith("fato:item:"))
    ?.descricao.match(/procedimento (\S+)\)/)?.[1];
}
