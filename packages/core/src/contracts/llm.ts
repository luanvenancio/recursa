import { z } from "zod";

export const fonteSchema = z.object({
  tipo: z.enum(["fato", "regra", "clausula"]),
  id: z.string().min(1),
});

export const afirmacaoSchema = z.object({
  texto: z.string().min(1),
  fontes: z.array(fonteSchema).min(1),
});

export const recursoLlmSaidaSchema = z.object({
  carta: z.string().min(1),
  xml: z.string().min(1),
  afirmacoes: z.array(afirmacaoSchema).min(1),
});

export type Fonte = z.infer<typeof fonteSchema>;
export type Afirmacao = z.infer<typeof afirmacaoSchema>;
export type RecursoLlmSaida = z.infer<typeof recursoLlmSaidaSchema>;
