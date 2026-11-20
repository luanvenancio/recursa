import type { Glosa, RecursoLlmSaida, Segmento } from "../../contracts";
import type { FatoCitavel } from "../fatos-recurso/montar-fatos";
import { afirmacoesDasFontes, fontesCitadas, montarXmlRecurso, textoDe } from "./justificativa";

/**
 * Carta, XML e afirmações saem da justificativa por regra fixa: o redator (template ou LLM)
 * só escolhe as palavras e onde cada referência entra.
 */
export function montarSaidaRecurso(
  glosa: Glosa,
  fatos: readonly FatoCitavel[],
  justificativa: Segmento[],
): RecursoLlmSaida {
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
}
