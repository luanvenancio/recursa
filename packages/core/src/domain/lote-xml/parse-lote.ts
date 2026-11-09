import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { Centavos, Guia, ItemFaturado, Lote } from "../../contracts";
import { type Result, erro, ok } from "../result";

/** Lote como o XML TISS o descreve (sem identidade de clínica/operadora do sistema). */
export type LoteXml = {
  numeroLote: string;
  registroANS: string;
  codigoPrestador: string;
  dataEnvio: string;
  competencia: string;
  guias: Guia[];
};

export type ErroParse =
  | { tipo: "xml_malformado"; detalhe: string }
  | { tipo: "estrutura_invalida"; detalhe: string }
  | { tipo: "valor_invalido"; campo: string; valor: string; guiaNumero?: string };

const parser = new XMLParser({
  ignoreAttributes: true,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
  isArray: (nome) => nome === "guiaSP-SADT" || nome === "procedimentoExecutado",
});

type No = Record<string, unknown>;
const ehNo = (v: unknown): v is No => typeof v === "object" && v !== null && !Array.isArray(v);
const filho = (no: unknown, nome: string): unknown => (ehNo(no) ? no[nome] : undefined);
const caminho = (no: unknown, ...nomes: string[]): unknown =>
  nomes.reduce<unknown>((acc, n) => filho(acc, n), no);
const texto = (v: unknown): string | undefined =>
  typeof v === "string" && v !== "" ? v : undefined;

/** "150.00" → 15000 (centavos), sem aritmética de ponto flutuante. */
function paraCentavos(valor: string): Centavos | null {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(valor);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Lê o XML TISS (ENVIO_LOTE_GUIAS com guias SP/SADT) e extrai o lote. Puro. */
export function parseLoteXml(xml: string): Result<LoteXml, ErroParse> {
  const valido = XMLValidator.validate(xml);
  if (valido !== true) return erro({ tipo: "xml_malformado", detalhe: valido.err.msg });
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    return erro({ tipo: "xml_malformado", detalhe: "DOCTYPE/ENTITY não são permitidos" });
  }
  let documento: unknown;
  try {
    documento = parser.parse(xml);
  } catch (e) {
    return erro({ tipo: "xml_malformado", detalhe: e instanceof Error ? e.message : String(e) });
  }
  const raiz = filho(documento, "mensagemTISS");
  const falta = (detalhe: string) => erro<ErroParse>({ tipo: "estrutura_invalida", detalhe });
  if (!ehNo(raiz)) return falta("raiz mensagemTISS ausente");

  const dataEnvio = texto(
    caminho(raiz, "cabecalho", "identificacaoTransacao", "dataRegistroTransacao"),
  );
  const registroANS = texto(caminho(raiz, "cabecalho", "destino", "registroANS"));
  const codigoPrestador = texto(
    caminho(raiz, "cabecalho", "origem", "identificacaoPrestador", "codigoPrestadorNaOperadora"),
  );
  const lote = caminho(raiz, "prestadorParaOperadora", "loteGuias");
  const numeroLote = texto(filho(lote, "numeroLote"));
  const brutas = caminho(lote, "guiasTISS", "guiaSP-SADT");
  if (!dataEnvio || !registroANS || !codigoPrestador || !numeroLote) {
    return falta("cabeçalho ou numeroLote incompleto");
  }
  if (!Array.isArray(brutas) || brutas.length === 0) return falta("lote sem guias");

  const guias: Guia[] = [];
  let competencia: string | undefined;
  for (const g of brutas) {
    const numero = texto(caminho(g, "cabecalhoGuia", "numeroGuiaPrestador"));
    const regGuia = texto(caminho(g, "cabecalhoGuia", "registroANS"));
    const carteira = texto(caminho(g, "dadosBeneficiario", "numeroCarteira"));
    const procs = caminho(g, "procedimentosExecutados", "procedimentoExecutado");
    if (!numero || !regGuia || !carteira || !Array.isArray(procs) || procs.length === 0) {
      return falta(`guia incompleta (${numero ?? "sem número"})`);
    }
    const itens: ItemFaturado[] = [];
    for (const p of procs) {
      const sequencial = texto(filho(p, "sequencialItem"));
      const codigo = texto(caminho(p, "procedimento", "codigoProcedimento"));
      const unitario = texto(filho(p, "valorUnitario"));
      const quantidade = texto(filho(p, "quantidadeExecutada"));
      const data = texto(filho(p, "dataExecucao"));
      if (!sequencial || !codigo || !unitario || !quantidade || !data) {
        return falta(`procedimento incompleto na guia ${numero}`);
      }
      const centavos = paraCentavos(unitario);
      if (centavos === null)
        return erro({
          tipo: "valor_invalido",
          campo: "valorUnitario",
          valor: unitario,
          guiaNumero: numero,
        });
      if (!/^\d+$/.test(quantidade)) {
        return erro({
          tipo: "valor_invalido",
          campo: "quantidadeExecutada",
          valor: quantidade,
          guiaNumero: numero,
        });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return erro({
          tipo: "valor_invalido",
          campo: "dataExecucao",
          valor: data,
          guiaNumero: numero,
        });
      }
      competencia ??= data.slice(0, 7);
      if (itens.some((i) => i.id === `${numero}-I${sequencial}`)) {
        return falta(`sequencialItem repetido na guia ${numero}`);
      }
      itens.push({
        id: `${numero}-I${sequencial}`,
        guiaNumero: numero,
        codigoProcedimento: codigo,
        valorFaturado: centavos * Number(quantidade),
      });
    }
    const indicacao = texto(caminho(g, "dadosSolicitacao", "indicacaoClinica"));
    guias.push({
      numero,
      itens,
      campos: {
        numeroCarteira: carteira,
        registroANS: regGuia,
        ...(indicacao ? { indicacaoClinica: indicacao } : {}),
      },
    });
  }
  if (!competencia) return falta("competência não encontrada");
  return ok({ numeroLote, registroANS, codigoPrestador, dataEnvio, competencia, guias });
}

/** Completa a identidade do lote (a resolução registroANS → operadora é do chamador). */
export function paraLote(p: LoteXml, ids: { clinicaId: string; operadoraId: string }): Lote {
  return {
    id: p.numeroLote,
    clinicaId: ids.clinicaId,
    operadoraId: ids.operadoraId,
    competencia: p.competencia,
    dataEnvio: p.dataEnvio,
    guias: p.guias,
  };
}
