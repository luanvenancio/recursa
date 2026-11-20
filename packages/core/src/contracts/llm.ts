import { z } from "zod";

export const fonteSchema = z.object({
  tipo: z.enum(["fato", "regra", "clausula"]),
  id: z.string().min(1),
});

export const afirmacaoSchema = z.object({
  texto: z.string().min(1),
  fontes: z.array(fonteSchema).min(1),
});

/**
 * A justificativa que vai à operadora: um parágrafo feito de texto livre e de referências.
 * Uma referência é um trecho ligado a um fato que o domínio montou (`fonteId`); o LLM só
 * escolhe onde ela entra no texto, nunca cria o fato.
 */
export const segmentoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("texto"), texto: z.string() }),
  z.object({ tipo: z.literal("ref"), fonteId: z.string().min(1), texto: z.string().min(1) }),
]);

export const recursoLlmSaidaSchema = z.object({
  carta: z.string().min(1),
  xml: z.string().min(1),
  afirmacoes: z.array(afirmacaoSchema).min(1),
  justificativa: z.array(segmentoSchema).min(1),
});

export type Segmento = z.infer<typeof segmentoSchema>;
export type Fonte = z.infer<typeof fonteSchema>;
export type Afirmacao = z.infer<typeof afirmacaoSchema>;
export type RecursoLlmSaida = z.infer<typeof recursoLlmSaidaSchema>;
