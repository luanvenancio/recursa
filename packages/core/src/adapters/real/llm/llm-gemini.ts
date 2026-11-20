import type { Glosa } from "../../../contracts";
import type { FatoCitavel } from "../../../domain/fatos-recurso/montar-fatos";
import { validarJustificativa } from "../../../domain/justificativa/justificativa";
import { montarSaidaRecurso } from "../../../domain/justificativa/saida-recurso";
import type { LlmPort, RecursoLlmSaida } from "../../../ports";
import { type PedidoLlm, converterSegmentos, montarPedido } from "./pedido";

/** Envia o pedido ao provedor e devolve o texto JSON da resposta (lança em falha de rede/API). */
export type TransporteLlm = (pedido: PedidoLlm) => Promise<string>;

/** O que aconteceu numa redação: quantas chamadas e por que as anteriores foram recusadas. */
export type RelatoRedacao = { tentativas: number; recusas: string[] };

export class ErroRedacaoLlm extends Error {
  constructor(
    mensagem: string,
    readonly recusas: string[],
  ) {
    super(mensagem);
    this.name = "ErroRedacaoLlm";
  }
}

const RESUMO = 2000;

/**
 * LlmPort sobre um provedor real. O modelo devolve só os segmentos da justificativa; o domínio
 * confere cada referência (a fonte existe e o texto sai dela), o tamanho e o parágrafo. Se
 * reprovar, pede uma correção com o motivo; se reprovar de novo, lança (a cadeia cai no template).
 */
export function criarLlmReal(opcoes: {
  transporte: TransporteLlm;
  tentativas?: number;
  aoRedigir?: (r: RelatoRedacao) => void;
}): LlmPort {
  const maximo = opcoes.tentativas ?? 2;
  return {
    redigirRecurso: ({ glosa, fatos }) =>
      redigir(glosa, fatos, opcoes.transporte, maximo, opcoes.aoRedigir),
  };
}

async function redigir(
  glosa: Glosa,
  fatos: readonly FatoCitavel[],
  transporte: TransporteLlm,
  maximo: number,
  aoRedigir?: (r: RelatoRedacao) => void,
): Promise<RecursoLlmSaida> {
  const recusas: string[] = [];
  let correcao: { erro: string; anterior: string } | undefined;
  for (let tentativa = 1; tentativa <= maximo; tentativa++) {
    const texto = await transporte(montarPedido(glosa, fatos, correcao));
    const motivo = conferir(texto, fatos);
    if (motivo._tag === "ok") {
      aoRedigir?.({ tentativas: tentativa, recusas });
      return montarSaidaRecurso(glosa, fatos, motivo.valor);
    }
    recusas.push(motivo.erro);
    correcao = { erro: motivo.erro, anterior: texto.slice(0, RESUMO) };
  }
  throw new ErroRedacaoLlm(`redação recusada após ${maximo} tentativas`, recusas);
}

function conferir(texto: string, fatos: readonly FatoCitavel[]) {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { _tag: "erro" as const, erro: "a resposta não é JSON válido" };
  }
  const segs = converterSegmentos(bruto);
  if (segs._tag === "erro") return segs;
  const valida = validarJustificativa(segs.valor, fatos);
  if (valida._tag === "erro") return { _tag: "erro" as const, erro: descrever(valida.erro) };
  return segs;
}

type ErroValidacao = Extract<ReturnType<typeof validarJustificativa>, { _tag: "erro" }>["erro"];

/** Motivo em palavras, para o modelo entender o que corrigir. */
function descrever(e: ErroValidacao): string {
  switch (e.motivo) {
    case "vazia":
      return "a justificativa está vazia";
    case "quebra_de_linha":
      return "a justificativa tem quebra de linha; use um único parágrafo";
    case "longa":
      return `a justificativa tem ${e.tamanho} caracteres; o limite é ${e.limite}`;
    case "sem_fonte":
      return "a justificativa não cita nenhuma fonte";
    case "fonte_inexistente":
      return `o fonteId "${e.fonteId}" não existe entre as fontes fornecidas`;
    case "ref_nao_confere":
      return `o texto "${e.texto}" não sai da fonte "${e.fonteId}"; copie um dos textosCitaveis dela`;
  }
}
