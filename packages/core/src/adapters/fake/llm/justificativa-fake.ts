import type { Glosa, Segmento } from "../../../contracts";
import type { FatoCitavel } from "../../../domain/fatos-recurso/montar-fatos";
import { formatarReais } from "../../../domain/justificativa/justificativa";

/**
 * Descrição em palavras dos códigos de glosa dos dados sintéticos. SINTÉTICO: não reflete a
 * tabela oficial da ANS.
 */
export const MOTIVOS: Readonly<Record<string, string>> = {
  "1801": "autorização prévia não localizada",
  "1705": "quantidade acima da contratada",
  "1301": "documentação incompleta",
  "1001": "beneficiário fora da cobertura na data",
};

const SAUDACAO = "Prezados,";
const DESPEDIDA = "Atenciosamente.";

const curto = (s: string) => s.split("-").at(-1) ?? s;
const texto = (t: string): Segmento => ({ tipo: "texto", texto: t });
const ref = (f: FatoCitavel, t: string): Segmento => ({ tipo: "ref", fonteId: f.id, texto: t });

/**
 * Justificativa por template: um parágrafo objetivo em que cada fato entra como referência
 * ao fato que o domínio montou. Regras violadas não são citadas (são erros da própria
 * clínica); cláusulas do contrato entram uma a uma. Sem aleatoriedade.
 */
export function redigirJustificativa(glosa: Glosa, fatos: readonly FatoCitavel[]): Segmento[] {
  const achar = (prefixo: string) => fatos.find((f) => f.id.startsWith(prefixo));
  const fatoGlosa = achar("fato:glosa:");
  const item = achar("fato:item:");
  const guia = achar("fato:guia:");
  const motivo = MOTIVOS[glosa.codigoGlosa];

  const segs: Segmento[] = [texto(`${SAUDACAO} contestamos a glosa `)];
  segs.push(fatoGlosa ? ref(fatoGlosa, glosa.codigoGlosa) : texto(glosa.codigoGlosa));
  if (motivo) segs.push(texto(` (${motivo})`));
  if (item) {
    segs.push(texto(", aplicada ao procedimento "));
    segs.push(ref(item, String(item.dados.codigoProcedimento)));
  }
  if (guia) {
    segs.push(texto(" da guia "));
    segs.push(ref(guia, curto(String(guia.dados.guiaNumero))));
  }
  segs.push(texto(", no valor de "));
  const valor = formatarReais(glosa.valorGlosado);
  segs.push(fatoGlosa ? ref(fatoGlosa, valor) : texto(valor));
  segs.push(texto("."));
  let primeira = true;
  for (const c of fatos.filter((f) => f.tipo === "clausula")) {
    segs.push(texto(primeira ? " Conforme o contrato: " : " Também: "));
    primeira = false;
    segs.push(ref(c, c.descricao.replace(/\.$/, "")));
    segs.push(texto("."));
  }
  segs.push(texto(` Solicitamos a revisão e o pagamento do valor glosado. ${DESPEDIDA}`));
  return segs;
}
