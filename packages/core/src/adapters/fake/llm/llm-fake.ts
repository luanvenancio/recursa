import type { FatoCitavel } from "../../../domain/fatos-recurso/montar-fatos";
import type { LlmPort, RecursoLlmSaida } from "../../../ports";

const PREFIXO: Record<FatoCitavel["tipo"], string> = {
  fato: "",
  regra: "Regra violada: ",
  clausula: "Cláusula contratual: ",
};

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
 * LlmPort determinístico por template: uma afirmação por fato recebido,
 * citando exatamente esse fato. A carta só acrescenta saudação e pedido
 * (não são afirmações de fato). Sem rede, sem relógio, sem aleatoriedade.
 * O XML é um recurso de glosa simplificado (não é o XML TISS oficial).
 */
export function criarLlmFake(): LlmPort {
  return {
    async redigirRecurso({ glosa, fatos }): Promise<RecursoLlmSaida> {
      const afirmacoes = fatos.map((f) => ({
        texto: `${PREFIXO[f.tipo]}${/[.!?]$/.test(f.descricao) ? f.descricao : `${f.descricao}.`}`,
        fontes: [{ tipo: f.tipo, id: f.id }],
      }));
      const carta = [
        "Prezada operadora,",
        ...afirmacoes.map((a) => a.texto),
        "Solicitamos a revisão da glosa.",
      ].join("\n");
      const fundamentos = afirmacoes
        .map(
          (a) =>
            `<fundamento fonte="${escapar(a.fontes[0]?.id ?? "")}">${escapar(a.texto)}</fundamento>`,
        )
        .join("");
      const fatoGlosa = fatos.find((f) => f.id === `fato:glosa:${glosa.itemId}`);
      const tagGlosa = fatoGlosa
        ? `<glosa fonte="${escapar(fatoGlosa.id)}" codigo="${escapar(String(fatoGlosa.dados.codigoGlosa))}" valor="${escapar(String(fatoGlosa.dados.valorGlosado))}"/>`
        : "";
      const xml = `<?xml version="1.0" encoding="UTF-8"?><recursoGlosa>${tagGlosa}<fundamentos>${fundamentos}</fundamentos></recursoGlosa>`;
      return { carta, xml, afirmacoes };
    },
  };
}
