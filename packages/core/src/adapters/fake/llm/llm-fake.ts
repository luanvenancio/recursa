import { montarSaidaRecurso } from "../../../domain/justificativa/saida-recurso";
import type { LlmPort, RecursoLlmSaida } from "../../../ports";
import { redigirJustificativa } from "./justificativa-fake";

/**
 * LlmPort determinístico por template. Redige a justificativa (um parágrafo em que cada fato
 * é uma referência ao fato do domínio); a carta, o XML e as afirmações saem dela pelo domínio.
 * Sem rede, sem relógio, sem aleatoriedade.
 */
export function criarLlmFake(): LlmPort {
  return {
    async redigirRecurso({ glosa, fatos }): Promise<RecursoLlmSaida> {
      return montarSaidaRecurso(glosa, fatos, redigirJustificativa(glosa, fatos));
    },
  };
}
