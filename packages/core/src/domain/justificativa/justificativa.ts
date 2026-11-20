import type { Fonte, Segmento } from "../../contracts";
import { type Result, erro, ok } from "../result";

/** Limite de caracteres da justificativa na operadora (lido no manual do Plan-Assiste MPU). */
export const LIMITE_JUSTIFICATIVA = 500;

type FatoParaConferir = {
  tipo: Fonte["tipo"];
  id: string;
  descricao: string;
  dados?: Record<string, string | number> | undefined;
};

export type ErroJustificativa =
  | { motivo: "vazia" }
  | { motivo: "quebra_de_linha" }
  | { motivo: "longa"; tamanho: number; limite: number }
  | { motivo: "sem_fonte" }
  | { motivo: "fonte_inexistente"; fonteId: string }
  | { motivo: "ref_nao_confere"; fonteId: string; texto: string };

export type JustificativaValida = {
  texto: string;
  /** Fontes citadas, sem repetir, na ordem em que aparecem no texto. */
  fontes: Fonte[];
  numerosSemFonte: string[];
};

export const textoDe = (segs: readonly Segmento[]) => segs.map((s) => s.texto).join("");

/** Números digitados fora de referências: afirmam algo sem fonte. */
export const numerosSemFonte = (segs: readonly Segmento[]): string[] =>
  segs.flatMap((s) => (s.tipo === "texto" ? (s.texto.match(/\d+(?:[.,]\d+)*/g) ?? []) : []));

/** "R$ 1.234,56", com espaço comum (a tela pode usar o espaço não separável; a conferência ignora a diferença). */
export function formatarReais(centavos: number): string {
  const sinal = centavos < 0 ? "-" : "";
  const abs = Math.abs(Math.round(centavos));
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(abs % 100).padStart(2, "0")}`;
}

const normalizar = (s: string) => s.replace(/\s+/g, " ").trim();
const pedacos = (s: string) => s.split(/[\s()\-]+/).filter((p) => p !== "");

/**
 * O texto de uma referência precisa sair do fato que ela cita: um valor dos dados (em
 * centavos, aceita também o formato em reais), a descrição inteira ou um pedaço dela
 * (a guia curta, o código do procedimento).
 */
function refConfere(fato: FatoParaConferir, texto: string): boolean {
  const t = normalizar(texto);
  const descricao = normalizar(fato.descricao);
  const valores = Object.values(fato.dados ?? {});
  const candidatos = [
    descricao,
    descricao.replace(/\.$/, ""),
    ...pedacos(descricao),
    ...valores.map(String),
    ...valores.filter((v): v is number => typeof v === "number").map(formatarReais),
    ...valores.filter((v): v is string => typeof v === "string").flatMap(pedacos),
  ];
  return candidatos.some((c) => normalizar(c) === t);
}

/**
 * Regras da justificativa que será enviada: um parágrafo, até o limite, e todo trecho de fato
 * é uma referência a um fato que o domínio montou, com o texto que esse fato sustenta. Texto
 * livre pode ter números (viram `numerosSemFonte`), mas o recurso precisa citar ao menos uma fonte.
 */
export function validarJustificativa(
  segs: readonly Segmento[],
  fatos: readonly FatoParaConferir[],
): Result<JustificativaValida, ErroJustificativa> {
  const texto = textoDe(segs);
  if (texto.trim() === "") return erro({ motivo: "vazia" });
  if (/[\r\n]/.test(texto)) return erro({ motivo: "quebra_de_linha" });
  if (texto.length > LIMITE_JUSTIFICATIVA) {
    return erro({ motivo: "longa", tamanho: texto.length, limite: LIMITE_JUSTIFICATIVA });
  }
  const porId = new Map(fatos.map((f) => [f.id, f]));
  for (const s of segs) {
    if (s.tipo !== "ref") continue;
    const fato = porId.get(s.fonteId);
    if (!fato) return erro({ motivo: "fonte_inexistente", fonteId: s.fonteId });
    if (!refConfere(fato, s.texto)) {
      return erro({ motivo: "ref_nao_confere", fonteId: s.fonteId, texto: s.texto });
    }
  }
  const fontes = fontesCitadas(segs, fatos);
  if (fontes.length === 0) return erro({ motivo: "sem_fonte" });
  return ok({ texto, fontes, numerosSemFonte: numerosSemFonte(segs) });
}

/** Fontes que o texto cita (sem repetir, na ordem em que aparecem); ignora referência a fato que não existe. */
export function fontesCitadas(
  segs: readonly Segmento[],
  fatos: readonly Pick<FatoParaConferir, "tipo" | "id">[],
): Fonte[] {
  const porId = new Map(fatos.map((f) => [f.id, f]));
  const fontes: Fonte[] = [];
  for (const s of segs) {
    if (s.tipo !== "ref") continue;
    const fato = porId.get(s.fonteId);
    if (fato && !fontes.some((f) => f.id === fato.id))
      fontes.push({ tipo: fato.tipo, id: fato.id });
  }
  return fontes;
}

const PREFIXO: Record<Fonte["tipo"], string> = {
  fato: "",
  regra: "Regra violada: ",
  clausula: "Cláusula contratual: ",
};

/** Uma afirmação por fonte citada, com a descrição do fato (o que a tela mostra como "o que o recurso afirma"). */
export function afirmacoesDasFontes(
  fontes: readonly Fonte[],
  fatos: readonly Pick<FatoParaConferir, "tipo" | "id" | "descricao">[],
) {
  return fontes.flatMap((f) => {
    const fato = fatos.find((x) => x.id === f.id);
    if (!fato) return [];
    const d = fato.descricao;
    return [{ texto: `${PREFIXO[f.tipo]}${/[.!?]$/.test(d) ? d : `${d}.`}`, fontes: [f] }];
  });
}

// Remove caracteres de controle proibidos em XML 1.0 (mantém tab, LF e CR).
const removerControle = (s: string) =>
  [...s]
    .filter((c) => {
      const n = c.charCodeAt(0);
      return n >= 0x20 || n === 0x09 || n === 0x0a || n === 0x0d;
    })
    .join("");

const escapar = (texto: string) =>
  removerControle(texto)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/**
 * XML do recurso a partir do texto aprovado. É um recurso de glosa simplificado (não é o XML
 * TISS oficial): a glosa, a justificativa e as fontes que ela cita.
 */
export function montarXmlRecurso(e: {
  glosa?: { fonteId: string; codigo: string; valor: number } | undefined;
  texto: string;
  fontes: readonly Fonte[];
}): string {
  const glosa = e.glosa
    ? `<glosa fonte="${escapar(e.glosa.fonteId)}" codigo="${escapar(e.glosa.codigo)}" valor="${e.glosa.valor}"/>`
    : "";
  const fontes = e.fontes
    .map((f) => `<fonte tipo="${escapar(f.tipo)}" id="${escapar(f.id)}"/>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><recursoGlosa>${glosa}<justificativa>${escapar(e.texto)}</justificativa><fontes>${fontes}</fontes></recursoGlosa>`;
}
