import {
  afirmacoesDasFontes,
  fontesCitadas,
  montarXmlRecurso,
  textoDe,
} from "../../../domain/justificativa/justificativa";
import type { LlmPort, RecursoLlmSaida } from "../../../ports";
import { redigirJustificativa } from "./justificativa-fake";

/**
 * LlmPort determinístico por template. Redige a justificativa (um parágrafo em que cada fato
 * é uma referência ao fato do domínio); a carta e o XML repetem esse parágrafo, e cada
 * afirmação é um fato que ele cita. Sem rede, sem relógio, sem aleatoriedade.
 */
export function criarLlmFake(): LlmPort {
  return {
    async redigirRecurso({ glosa, fatos }): Promise<RecursoLlmSaida> {
      const justificativa = redigirJustificativa(glosa, fatos);
      const carta = textoDe(justificativa);
      const fontes = fontesCitadas(justificativa, fatos);
      const afirmacoes = afirmacoesDasFontes(fontes, fatos);
      const fatoGlosa = fatos.find((f) => f.id === `fato:glosa:${glosa.itemId}`);
      const xml = montarXmlRecurso({
        glosa: fatoGlosa
          ? {
              fonteId: fatoGlosa.id,
              codigo: String(fatoGlosa.dados.codigoGlosa),
              valor: Number(fatoGlosa.dados.valorGlosado),
            }
          : undefined,
        texto: carta,
        fontes,
      });
      return { carta, xml, afirmacoes, justificativa };
    },
  };
}
