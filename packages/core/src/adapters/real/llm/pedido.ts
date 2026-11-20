import type { Glosa, Segmento } from "../../../contracts";
import type { FatoCitavel } from "../../../domain/fatos-recurso/montar-fatos";
import { LIMITE_JUSTIFICATIVA, formatarReais } from "../../../domain/justificativa/justificativa";
import { MOTIVOS } from "../../fake/llm/justificativa-fake";

/** Suba quando mudar instruções ou schema: invalida o cache gravado com a versão anterior. */
export const VERSAO_PROMPT = "2026-11-20.1";

/** Margem sob o limite da operadora: o modelo conta caracteres mal. */
const ALVO_CARACTERES = LIMITE_JUSTIFICATIVA - 60;

/**
 * Schema que o modelo preenche. Achatado de propósito (sem união discriminada, sem minLength):
 * o Gemini aceita só um subconjunto de JSON Schema. O domínio valida o resto.
 */
export const SCHEMA_RESPOSTA = {
  type: "object",
  properties: {
    segmentos: {
      type: "array",
      description: "O parágrafo da justificativa, em ordem, dividido em trechos.",
      items: {
        type: "object",
        properties: {
          tipo: {
            type: "string",
            enum: ["texto", "ref"],
            description: "texto: palavras livres, sem números. ref: trecho que cita uma fonte.",
          },
          texto: { type: "string" },
          fonteId: {
            type: "string",
            description: "Id da fonte quando tipo = ref; string vazia quando tipo = texto.",
          },
        },
        required: ["tipo", "texto", "fonteId"],
      },
    },
  },
  required: ["segmentos"],
} as const;

export type PedidoLlm = {
  /** Fixo entre chamadas: vem primeiro para aproveitar o cache implícito do provedor. */
  instrucoes: string;
  /** Fatos da glosa e, na correção, o erro da tentativa anterior. */
  mensagem: string;
  schema: typeof SCHEMA_RESPOSTA;
};

export const INSTRUCOES = `Você redige a justificativa de um recurso de glosa administrativa enviado por uma clínica a uma operadora de plano de saúde no Brasil.

Regras obrigatórias:
1. Use só as fontes fornecidas. Não invente fatos, datas, valores, normas, nomes ou documentos.
2. Todo número, código, valor, número de guia ou trecho de cláusula entra como segmento "ref", com o "fonteId" da fonte e um "texto" copiado exatamente de um dos "textosCitaveis" dessa fonte.
3. Segmentos "texto" são palavras de ligação e argumento, sem nenhum dígito, e com "fonteId" vazio.
4. Um único parágrafo, sem quebra de linha, com no máximo ${ALVO_CARACTERES} caracteres somando todos os segmentos.
5. Não cite fontes do tipo "regra": são falhas da própria clínica e enfraquecem o recurso.
6. Cite a glosa e ao menos uma cláusula do contrato quando houver. Não faça julgamento clínico.
7. Tom formal e objetivo. Comece com "Prezados," e termine pedindo a revisão e o pagamento do valor glosado.
Os espaços entre palavras fazem parte do "texto" dos segmentos: o parágrafo final é a concatenação de todos.`;

/** Textos que uma referência a este fato pode usar (o domínio aceita esses e pedaços da descrição). */
export function textosCitaveis(f: FatoCitavel): string[] {
  const valores = Object.entries(f.dados)
    .filter(([k]) => !k.startsWith("fonte") && k !== "abrangencia")
    .map(([, v]) => v);
  const textos = [
    f.descricao.replace(/\.$/, ""),
    ...valores.map(String),
    ...valores.filter((v): v is number => typeof v === "number").map(formatarReais),
  ];
  return [...new Set(textos)];
}

export function montarPedido(
  glosa: Glosa,
  fatos: readonly FatoCitavel[],
  correcao?: { erro: string; anterior: string },
): PedidoLlm {
  const fontes = fatos.map((f) => ({
    fonteId: f.id,
    tipo: f.tipo,
    descricao: f.descricao,
    textosCitaveis: textosCitaveis(f),
  }));
  const motivo = MOTIVOS[glosa.codigoGlosa];
  const partes = [
    `Glosa: código ${glosa.codigoGlosa}${motivo ? ` (${motivo})` : ""}.`,
    `Fontes:\n${JSON.stringify(fontes, null, 1)}`,
  ];
  if (correcao) {
    partes.push(
      `Sua resposta anterior foi recusada pela validação: ${correcao.erro}\nResposta recusada: ${correcao.anterior}\nCorrija seguindo as regras.`,
    );
  }
  return { instrucoes: INSTRUCOES, mensagem: partes.join("\n\n"), schema: SCHEMA_RESPOSTA };
}

export type Convertido = { _tag: "ok"; valor: Segmento[] } | { _tag: "erro"; erro: string };

/** Converte a resposta achatada do modelo em segmentos do domínio; recusa o que não fecha. */
export function converterSegmentos(bruto: unknown): Convertido {
  const lista = (bruto as { segmentos?: unknown } | null)?.segmentos;
  if (!Array.isArray(lista) || lista.length === 0) {
    return { _tag: "erro", erro: "resposta sem segmentos" };
  }
  const segs: Segmento[] = [];
  for (const item of lista) {
    const s = (item ?? {}) as Record<string, unknown>;
    const texto = typeof s.texto === "string" ? s.texto : null;
    const fonteId = typeof s.fonteId === "string" ? s.fonteId.trim() : "";
    if (texto === null) return { _tag: "erro", erro: "segmento sem texto" };
    if (s.tipo === "texto") {
      segs.push({ tipo: "texto", texto });
    } else if (s.tipo === "ref") {
      if (fonteId === "" || texto.trim() === "") {
        return { _tag: "erro", erro: "referência sem fonteId ou sem texto" };
      }
      segs.push({ tipo: "ref", fonteId, texto });
    } else {
      return { _tag: "erro", erro: `tipo de segmento desconhecido: ${String(s.tipo)}` };
    }
  }
  return { _tag: "ok", valor: segs };
}
