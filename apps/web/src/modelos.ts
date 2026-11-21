import type { ErroApi, ErroLeitura, ItemFila, ResultadoLote, Violacao } from "./api";

export type ErroXsdModelo = {
  linha: number | null;
  rotuloLinha: string;
  /** Nome do elemento XML citado na mensagem do xmllint, quando houver. */
  elemento: string | null;
  mensagem: string;
};
export type ViolacaoModelo = {
  regra: Violacao["regra"];
  rotulo: string;
  localizacao: string;
  detalhe: string;
};
export type ModeloResultadoLote = {
  estado: "aceito" | "rejeitado_xsd" | "rejeitado_contrato" | "ilegivel";
  errosXsd: ErroXsdModelo[];
  violacoes: ViolacaoModelo[];
  leitura?: ErroLeitura;
  resumo?: { loteId: string; itens: number; glosas: number; linhasSemCorrespondencia: number };
};

const ROTULOS: Record<Violacao["regra"], string> = {
  prazo_envio: "Prazo de envio vencido",
  campo_obrigatorio: "Campo obrigatório ausente",
};

/** "Element '{ns}Padrao': ..." → "Padrao". */
const elementoDe = (mensagem: string): string | null =>
  /Element '(?:\{[^}]*\})?([^']+)'/.exec(mensagem)?.[1] ?? null;

/** Transforma a resposta de POST /lotes no que a tela mostra. Puro. */
export function modeloResultadoLote(r: ResultadoLote): ModeloResultadoLote {
  const errosXsd = r.xsd.erros.map((e) => ({
    linha: e.linha,
    rotuloLinha: e.linha === null ? "linha desconhecida" : `linha ${e.linha}`,
    elemento: elementoDe(e.mensagem),
    mensagem: e.mensagem,
  }));
  const violacoes = r.violacoes.map((v) => ({
    regra: v.regra,
    rotulo: ROTULOS[v.regra],
    localizacao: v.guiaNumero
      ? `guia ${v.guiaNumero}${v.campo ? ` · campo ${v.campo}` : ""}`
      : "lote inteiro",
    detalhe: v.detalhe,
  }));
  if (r.aceito) {
    return {
      estado: "aceito",
      errosXsd,
      violacoes,
      resumo: {
        loteId: r.lote?.id ?? "",
        itens: r.conciliacao?.itens.length ?? 0,
        glosas: r.conciliacao?.glosas.length ?? 0,
        linhasSemCorrespondencia: r.conciliacao?.demonstrativoSemCorrespondencia.length ?? 0,
      },
    };
  }
  // Se o parser não leu mas o XSD aponta o problema (valor/estrutura), é erro de schema.
  // "Ilegível" fica para XML malformado ou para XML válido que o sistema não sabe ler.
  if (r.leitura && (r.leitura.tipo === "xml_malformado" || r.xsd.valid)) {
    return { estado: "ilegivel", errosXsd, violacoes, leitura: r.leitura };
  }
  return { estado: r.xsd.valid ? "rejeitado_contrato" : "rejeitado_xsd", errosXsd, violacoes };
}

const MENSAGENS: Record<string, string | ((e: ErroApi) => string)> = {
  contrato_nao_encontrado: "Não há contrato cadastrado para esta clínica e operadora.",
  lote_nao_encontrado: "Lote não encontrado.",
  glosa_nao_encontrada: "Glosa não encontrada para este item.",
  recurso_nao_encontrado: "Recurso não encontrado.",
  operadora_desconhecida: (e) =>
    `Operadora desconhecida${e.registroANS ? ` (registro ANS ${String(e.registroANS)})` : ""}.`,
  estado_invalido: (e) =>
    `O recurso está em "${String(e.status ?? "?")}" e precisa estar em "${String(e.esperado ?? "?")}" para esta ação.`,
  recurso_ja_existe: "Já existe um recurso para este item.",
  lote_ja_existe: "Este lote já foi enviado anteriormente.",
  dominio: "Os dados enviados violam uma regra do sistema (conciliação ou contrato).",
  falha_port: "Um serviço externo falhou. Tente novamente.",
  saida_llm_invalida: "O texto gerado para o recurso é inválido e foi descartado.",
  fonte_inexistente: "O texto gerado citou uma fonte inexistente e foi descartado.",
  justificativa_invalida: (e) => {
    const p = (e.problema ?? {}) as { motivo?: string; limite?: number };
    switch (p.motivo) {
      case "vazia":
        return "A justificativa está vazia. Escreva o texto ou use Restaurar sugestão.";
      case "quebra_de_linha":
        return "A justificativa é um parágrafo só. Junte o texto, sem quebra de linha.";
      case "longa":
        return `A justificativa passa do limite de ${p.limite ?? 500} caracteres. Encurte o texto.`;
      case "sem_fonte":
        return "A justificativa não cita nenhum fato. Insira um com /.";
      default:
        return "Um trecho citado não confere com o fato. Insira o fato de novo com / ou use Restaurar sugestão.";
    }
  },
  checagem_reprovada:
    'O recurso reprovou em uma checagem e não foi enviado. Veja "Checagens antes de enviar" abaixo.',
  corte_invalido: "O corte informado é inválido.",
  corpo_invalido: "Os dados enviados estão incompletos ou em formato inválido.",
  requisicao_invalida: "Requisição inválida ou grande demais.",
  falha_interna: "Erro interno inesperado.",
  rede: "Não foi possível falar com a API. Ela está rodando?",
  resposta_invalida: "A API respondeu algo que não foi possível ler.",
};

/** Mensagem em português para qualquer erro da API (ou local). */
export function mensagemDeErro(e: ErroApi): string {
  const m = MENSAGENS[e.tipo];
  if (m === undefined) return `Erro: ${e.tipo}`;
  return typeof m === "function" ? m(e) : m;
}

/**
 * O que um lote aceito pôs na fila, em dinheiro. Puro. Glosas com prazo de recurso vencido
 * não entram na fila nem no retorno esperado: só são contadas, para a faturista saber que
 * perdeu esse dinheiro.
 */
export type ResumoLoteNaFila = {
  /** Glosas do lote que ainda dá para recorrer (estão na fila). */
  glosas: number;
  valorGlosado: number;
  retornoEsperado: number;
  valem: number;
  vencidas: { itens: number; valor: number };
  operadoraId: string | null;
};
export function resumoLoteNaFila(
  fila: { ativa: readonly ItemFila[]; expirados: readonly ItemFila[] },
  loteId: string,
): ResumoLoteNaFila {
  const doLote = (xs: readonly ItemFila[]) => xs.filter((i) => i.loteId === loteId);
  const itens = doLote(fila.ativa);
  const vencidas = doLote(fila.expirados);
  return {
    glosas: itens.length,
    valorGlosado: itens.reduce((s, i) => s + i.valorGlosado, 0),
    retornoEsperado: itens.reduce((s, i) => s + i.retornoEsperado, 0),
    valem: itens.filter((i) => i.recomendacao === "vale").length,
    vencidas: { itens: vencidas.length, valor: vencidas.reduce((s, i) => s + i.valorGlosado, 0) },
    operadoraId: (itens[0] ?? vencidas[0])?.operadoraId ?? null,
  };
}
