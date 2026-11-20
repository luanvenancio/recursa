import type { Segmento } from "../../api";
import { procedimentoDe } from "./regras";

/**
 * A justificativa que vai para a operadora. Pelo que a pesquisa achou nos manuais de
 * operadora, é um texto curto por item: até 500 caracteres, sem quebra de linha. É um
 * parágrafo só, feito de texto livre e de "referências": trechos ligados a um fato que o
 * domínio montou (código da glosa, guia, valor, cláusula). A sugestão vem do recurso (o
 * LlmPort devolve os segmentos); a faturista edita à vontade, e o que ela aprova é o que a API
 * valida, grava e envia.
 */
export type { Segmento };

export type FatoCitavel = {
  tipo: "fato" | "regra" | "clausula";
  id: string;
  descricao: string;
  dados?: Record<string, string | number> | undefined;
};

export const textoDe = (segs: readonly Segmento[]) => segs.map((s) => s.texto).join("");
export const tamanho = (segs: readonly Segmento[]) => textoDe(segs).length;
export const refsUsadas = (segs: readonly Segmento[]) =>
  segs.flatMap((s) => (s.tipo === "ref" ? [s.fonteId] : []));

/** Números digitados à mão, fora de referências: afirmam algo sem fonte. */
export function numerosSemFonte(segs: readonly Segmento[]): string[] {
  return segs.flatMap((s) => (s.tipo === "texto" ? (s.texto.match(/\d+(?:[.,]\d+)*/g) ?? []) : []));
}

const curto = (s: string) => s.split("-").at(-1) ?? s;

/** Uma referência que a faturista pode inserir: o texto do trecho e de onde ele vem. */
export type ReferenciaOferecida = {
  fonteId: string;
  /** Linha do menu de inserção. */
  rotulo: string;
  /** Texto que entra na justificativa. */
  texto: string;
  tipo: FatoCitavel["tipo"];
};

/** O que cada fato vira dentro do texto: um trecho curto e legível, não o id bruto. */
export function referenciasDe(fatos: readonly FatoCitavel[]): ReferenciaOferecida[] {
  return fatos.map((f) => {
    if (f.id.startsWith("fato:glosa:")) {
      const codigo = String(f.dados?.codigoGlosa ?? "");
      return { fonteId: f.id, tipo: f.tipo, rotulo: `Código da glosa ${codigo}`, texto: codigo };
    }
    if (f.id.startsWith("fato:item:")) {
      const proc = procedimentoDe([f]) ?? f.descricao;
      return { fonteId: f.id, tipo: f.tipo, rotulo: `Procedimento ${proc}`, texto: proc };
    }
    if (f.id.startsWith("fato:guia:")) {
      const guia = curto(f.id.slice("fato:guia:".length));
      return { fonteId: f.id, tipo: f.tipo, rotulo: `Guia ${guia}`, texto: guia };
    }
    const texto = f.descricao.replace(/\.$/, "");
    return { fonteId: f.id, tipo: f.tipo, rotulo: texto, texto };
  });
}

/** O valor glosado como referência, ligado ao fato da glosa (a fonte do valor). */
export function referenciaDoValor(
  fatos: readonly FatoCitavel[],
  centavos: number,
  formatar: (centavos: number) => string,
): ReferenciaOferecida | null {
  const glosa = fatos.find((f) => f.id.startsWith("fato:glosa:"));
  if (!glosa) return null;
  const texto = formatar(centavos);
  return { fonteId: glosa.id, tipo: glosa.tipo, rotulo: `Valor glosado ${texto}`, texto };
}
