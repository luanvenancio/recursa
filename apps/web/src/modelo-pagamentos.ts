import type { PagamentoDetalhado } from "./api";
import { formatarReais, rotuloOperadora } from "./modelo-fila";

export type LinhaPagamento = {
  recursoId: string;
  itemId: string | null;
  operadora: string;
  resultado: "pago" | "negado";
  valorPago: string;
  /** Taxa do contrato, ex.: "21%". */
  taxa: string;
  taxaCobrada: string;
  /** A conta mostrada na tela: valor pago × taxa = taxa cobrada. */
  conta: string;
  /** taxaRegistrada == round(valorPago × taxa do contrato). */
  confere: boolean;
};
export type ModeloPagamentos = {
  resumo: {
    recursos: number;
    pagos: number;
    negados: number;
    valorRecuperado: string;
    taxaCobrada: string;
    /** Valor recuperado menos a taxa de êxito: o que fica para a clínica. */
    fica: string;
  };
  linhas: LinhaPagamento[];
};

type Taxa = Pick<PagamentoDetalhado, "valorPago" | "taxaExito" | "taxaRegistrada">;

/** 0,21 → "21%"; 0,125 → "12,5%" (uma casa decimal só quando a taxa não é inteira). */
export const percentual = (taxa: number) =>
  `${String(Number((taxa * 100).toFixed(1))).replace(".", ",")}%`;

/** Frase única para a aba Recurso e a de Pagamentos (taxa só sobre o valor pago). */
export function descreverTaxa(p: Taxa): string {
  if (p.valorPago <= 0) return "Nada foi pago, então não há taxa de êxito.";
  return `Taxa de êxito cobrada: ${formatarReais(p.taxaRegistrada)} (${percentual(p.taxaExito)} de ${formatarReais(p.valorPago)} pagos).`;
}

/** A conta de um envio, com os nomes e a aritmética de Pagamentos: recuperado − taxa = fica. */
export function contaDoEnvio(p: Taxa) {
  return {
    pago: p.valorPago > 0,
    recuperado: formatarReais(p.valorPago),
    taxa: percentual(p.taxaExito),
    taxaCobrada: formatarReais(p.taxaRegistrada),
    fica: formatarReais(p.valorPago - p.taxaRegistrada),
  };
}

export function modeloPagamentos(lista: PagamentoDetalhado[]): ModeloPagamentos {
  const linhas = lista.map((p): LinhaPagamento => {
    const pago = p.valorPago > 0;
    return {
      recursoId: p.recursoId,
      itemId: p.itemId,
      operadora: p.operadoraId ? rotuloOperadora(p.operadoraId) : "Operadora desconhecida",
      resultado: pago ? "pago" : "negado",
      valorPago: formatarReais(p.valorPago),
      taxa: percentual(p.taxaExito),
      taxaCobrada: formatarReais(p.taxaRegistrada),
      conta: pago
        ? `${formatarReais(p.valorPago)} × ${percentual(p.taxaExito)} = ${formatarReais(p.taxaRegistrada)}`
        : "Nada foi pago: sem taxa",
      confere: p.taxaRegistrada === Math.round(p.valorPago * p.taxaExito),
    };
  });
  const recuperado = lista.reduce((s, p) => s + p.valorPago, 0);
  const taxa = lista.reduce((s, p) => s + p.taxaRegistrada, 0);
  const pagos = linhas.filter((l) => l.resultado === "pago").length;
  return {
    resumo: {
      recursos: linhas.length,
      pagos,
      negados: linhas.length - pagos,
      valorRecuperado: formatarReais(recuperado),
      taxaCobrada: formatarReais(taxa),
      fica: formatarReais(recuperado - taxa),
    },
    linhas,
  };
}
