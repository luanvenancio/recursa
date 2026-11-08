import type { Lote } from "../contracts";
import type { DadosSinteticos } from "./gerador";

const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const reais = (centavos: number) => (centavos / 100).toFixed(2);

/** Hash sintético de 32 hex (FNV-1a repetido). Não é o MD5 do padrão: dado sintético. */
const hashSintetico = (texto: string): string => {
  let h = 0x811c9dc5;
  let saida = "";
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < texto.length; i++) {
      h ^= texto.charCodeAt(i) + r;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    saida += h.toString(16).padStart(8, "0");
  }
  return saida;
};

/**
 * Serializa um Lote sintético para XML TISS 4.03.00 (mensagem ENVIO_LOTE_GUIAS,
 * apenas guias SP/SADT). Função pura; a validação contra o XSD fica nos testes.
 */
export function serializarLoteXml(dados: DadosSinteticos, lote: Lote): string {
  const op = dados.operadoras.find((o) => o.id === lote.operadoraId);
  if (!op) throw new Error(`operadora desconhecida: ${lote.operadoraId}`);
  const contratado =
    "<ans:contratadoSolicitante><ans:codigoPrestadorNaOperadora>SINT-CLIN-001</ans:codigoPrestadorNaOperadora></ans:contratadoSolicitante>";
  const executante =
    "<ans:contratadoExecutante><ans:codigoPrestadorNaOperadora>SINT-CLIN-001</ans:codigoPrestadorNaOperadora></ans:contratadoExecutante>";
  const dataAtendimento = `${lote.competencia}-15`;

  const guias = lote.guias
    .map((g) => {
      const procs = g.itens
        .map(
          (it, i) =>
            `<ans:procedimentoExecutado><ans:sequencialItem>${i + 1}</ans:sequencialItem><ans:dataExecucao>${dataAtendimento}</ans:dataExecucao><ans:procedimento><ans:codigoTabela>22</ans:codigoTabela><ans:codigoProcedimento>${esc(it.codigoProcedimento)}</ans:codigoProcedimento><ans:descricaoProcedimento>Procedimento sintético ${esc(it.codigoProcedimento)}</ans:descricaoProcedimento></ans:procedimento><ans:quantidadeExecutada>1</ans:quantidadeExecutada><ans:reducaoAcrescimo>1.00</ans:reducaoAcrescimo><ans:valorUnitario>${reais(it.valorFaturado)}</ans:valorUnitario><ans:valorTotal>${reais(it.valorFaturado)}</ans:valorTotal></ans:procedimentoExecutado>`,
        )
        .join("");
      const total = reais(g.itens.reduce((s, it) => s + it.valorFaturado, 0));
      return `<ans:guiaSP-SADT><ans:cabecalhoGuia><ans:registroANS>${op.registroANS}</ans:registroANS><ans:numeroGuiaPrestador>${esc(g.numero)}</ans:numeroGuiaPrestador></ans:cabecalhoGuia><ans:dadosBeneficiario><ans:numeroCarteira>${esc(g.campos?.numeroCarteira ?? "")}</ans:numeroCarteira><ans:atendimentoRN>N</ans:atendimentoRN></ans:dadosBeneficiario><ans:dadosSolicitante>${contratado}<ans:nomeContratadoSolicitante>${esc(dados.clinica.nome)}</ans:nomeContratadoSolicitante><ans:profissionalSolicitante><ans:conselhoProfissional>06</ans:conselhoProfissional><ans:numeroConselhoProfissional>0000001</ans:numeroConselhoProfissional><ans:UF>35</ans:UF><ans:CBOS>225125</ans:CBOS></ans:profissionalSolicitante></ans:dadosSolicitante><ans:dadosSolicitacao><ans:caraterAtendimento>1</ans:caraterAtendimento>${g.campos?.indicacaoClinica ? `<ans:indicacaoClinica>${esc(g.campos.indicacaoClinica)}</ans:indicacaoClinica>` : ""}</ans:dadosSolicitacao><ans:dadosExecutante>${executante}<ans:CNES>0000000</ans:CNES></ans:dadosExecutante><ans:dadosAtendimento><ans:tipoAtendimento>04</ans:tipoAtendimento><ans:indicacaoAcidente>9</ans:indicacaoAcidente><ans:regimeAtendimento>01</ans:regimeAtendimento></ans:dadosAtendimento><ans:procedimentosExecutados>${procs}</ans:procedimentosExecutados><ans:valorTotal><ans:valorProcedimentos>${total}</ans:valorProcedimentos><ans:valorTotalGeral>${total}</ans:valorTotalGeral></ans:valorTotal></ans:guiaSP-SADT>`;
    })
    .join("");

  const corpo = `<ans:prestadorParaOperadora><ans:loteGuias><ans:numeroLote>${esc(lote.id.replace(/^op-/, "").slice(0, 12))}</ans:numeroLote><ans:guiasTISS>${guias}</ans:guiasTISS></ans:loteGuias></ans:prestadorParaOperadora>`;
  const cabecalho = `<ans:cabecalho><ans:identificacaoTransacao><ans:tipoTransacao>ENVIO_LOTE_GUIAS</ans:tipoTransacao><ans:sequencialTransacao>1</ans:sequencialTransacao><ans:dataRegistroTransacao>${lote.dataEnvio}</ans:dataRegistroTransacao><ans:horaRegistroTransacao>10:00:00</ans:horaRegistroTransacao></ans:identificacaoTransacao><ans:origem><ans:identificacaoPrestador><ans:codigoPrestadorNaOperadora>SINT-CLIN-001</ans:codigoPrestadorNaOperadora></ans:identificacaoPrestador></ans:origem><ans:destino><ans:registroANS>${op.registroANS}</ans:registroANS></ans:destino><ans:Padrao>4.03.00</ans:Padrao></ans:cabecalho>`;
  return `<?xml version="1.0" encoding="UTF-8"?><ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas">${cabecalho}${corpo}<ans:epilogo><ans:hash>${hashSintetico(cabecalho + corpo)}</ans:hash></ans:epilogo></ans:mensagemTISS>`;
}
