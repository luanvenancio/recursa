import type { Recurso } from "./api";
import { formatarReais } from "./modelo-fila";

type TipoFonte = "fato" | "regra" | "clausula";

const ROTULO_TIPO: Record<TipoFonte, string> = {
  fato: "Fato",
  regra: "Regra violada",
  clausula: "Cláusula",
};

const ROTULO_STATUS: Record<Recurso["status"], string> = {
  rascunho: "Rascunho",
  aprovado: "Aprovado",
  enviado: "Enviado",
  respondido: "Respondido pela operadora",
};

export type FonteModelo = {
  id: string;
  rotuloTipo: string;
  /** Descrição do fato citado; null quando a fonte não está entre os fatos gravados. */
  descricao: string | null;
  semFato: boolean;
};
export type ModeloRecurso = {
  status: { rotulo: string; etapa: Recurso["status"] };
  podeAprovar: boolean;
  podeEnviar: boolean;
  /** Por que "Enviar" está bloqueado (null quando pode enviar ou já foi enviado). */
  motivoEnvioBloqueado: string | null;
  fatos: {
    id: string;
    rotuloTipo: string;
    descricao: string;
    /** Manual público de onde a cláusula veio (só cláusulas espelhadas de manual). */
    fonte: { documento: string; url: string; pagina?: number; trecho?: string } | null;
  }[];
  paragrafos: string[];
  afirmacoes: { texto: string; fontes: FonteModelo[] }[];
  resposta: { resultado: "pago" | "negado"; valor: string } | null;
};

function fonteDoFato(dados: Record<string, string | number> | undefined) {
  const url = dados?.fonteUrl;
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) return null;
  const pagina = dados?.fontePagina;
  const trecho = dados?.fonteTrecho;
  return {
    documento: String(dados?.fonteDocumento ?? url),
    url,
    ...(typeof pagina === "number" ? { pagina } : {}),
    ...(typeof trecho === "string" ? { trecho } : {}),
  };
}

/**
 * Modelo da tela de revisão. Regra central (critério 6): só um recurso APROVADO
 * pode ser enviado; aprovar só vale para rascunho.
 */
export function modeloRecurso(r: Recurso): ModeloRecurso {
  const fatos = r.fatos ?? [];
  const porChave = new Map(fatos.map((f) => [`${f.tipo}|${f.id}`, f]));
  return {
    status: { rotulo: ROTULO_STATUS[r.status], etapa: r.status },
    podeAprovar: r.status === "rascunho",
    podeEnviar: r.status === "aprovado",
    motivoEnvioBloqueado:
      r.status === "rascunho" ? "Aprove o recurso para habilitar o envio." : null,
    fatos: fatos.map((f) => ({
      id: f.id,
      rotuloTipo: ROTULO_TIPO[f.tipo],
      descricao: f.descricao,
      fonte: fonteDoFato(f.dados),
    })),
    paragrafos: r.carta.split("\n").filter((p) => p.trim() !== ""),
    afirmacoes: r.afirmacoes.map((a) => ({
      texto: a.texto,
      fontes: a.fontes.map((f) => {
        const fato = porChave.get(`${f.tipo}|${f.id}`);
        return {
          id: f.id,
          rotuloTipo: ROTULO_TIPO[f.tipo],
          descricao: fato?.descricao ?? null,
          semFato: fato === undefined,
        };
      }),
    })),
    resposta:
      r.status === "respondido" && r.resultado
        ? { resultado: r.resultado, valor: formatarReais(r.valorPago ?? 0) }
        : null,
  };
}
