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

// ---------------------------------------------------------------- tela Pagamentos (extrato)

/** Uma linha do extrato: um recurso enviado e o que a operadora pagou nele. */
export type Movimento = {
  recursoId: string;
  itemId: string | null;
  guia: string;
  codigoGlosa: string | null;
  /** Motivo em palavras vindo da API; null quando ela não manda. */
  motivoGlosa: string | null;
  operadoraId: string;
  /** AAAA-MM-DD; "" quando o registro não tem data. */
  pagoEm: string;
  recuperado: number;
  taxaExito: number;
  taxa: number;
  ficou: number;
};
export type Totais = { recuperado: number; taxa: number; ficou: number };
export type GrupoOperadora = Totais & {
  operadoraId: string;
  taxaExito: number;
  movimentos: Movimento[];
};

/** "PRESTADOR-2026-004812" → "004812": o mesmo número curto da tabela de Glosas. */
const guiaCurta = (n: string | null | undefined) => (n ? (n.split("-").at(-1) ?? n) : "—");

export const movimentos = (lista: readonly PagamentoDetalhado[]): Movimento[] =>
  lista.map((p) => ({
    recursoId: p.recursoId,
    itemId: p.itemId,
    guia: guiaCurta(p.guiaNumero),
    codigoGlosa: p.codigoGlosa ?? null,
    motivoGlosa: p.motivoGlosa ?? null,
    operadoraId: p.operadoraId ?? "",
    pagoEm: p.pagoEm ?? "",
    recuperado: p.valorPago,
    taxaExito: p.taxaExito,
    taxa: p.taxaRegistrada,
    ficou: p.valorPago - p.taxaRegistrada,
  }));

export const totais = (m: readonly Movimento[]): Totais => ({
  recuperado: m.reduce((s, x) => s + x.recuperado, 0),
  taxa: m.reduce((s, x) => s + x.taxa, 0),
  ficou: m.reduce((s, x) => s + x.ficou, 0),
});

/** Meses com pagamento (AAAA-MM), do mais recente ao mais antigo. */
export const mesesComPagamento = (m: readonly Movimento[]): string[] =>
  [...new Set(m.map((x) => x.pagoEm.slice(0, 7)).filter(Boolean))].sort().reverse();

/** `mes` = "todos" ou AAAA-MM. */
export const doMes = (m: readonly Movimento[], mes: string): Movimento[] =>
  mes === "todos" ? [...m] : m.filter((x) => x.pagoEm.startsWith(mes));

/**
 * Agrupa por operadora (a que deixou mais para a clínica primeiro); dentro do grupo, do
 * pagamento mais recente ao mais antigo, e os não pagos no fim.
 */
export function porOperadora(m: readonly Movimento[]): GrupoOperadora[] {
  const g = new Map<string, Movimento[]>();
  for (const x of m) g.set(x.operadoraId, [...(g.get(x.operadoraId) ?? []), x]);
  return [...g]
    .map(([operadoraId, l]) => ({
      operadoraId,
      taxaExito: l[0]?.taxaExito ?? 0,
      movimentos: [...l].sort(
        (a, b) =>
          Number(b.recuperado > 0) - Number(a.recuperado > 0) || b.pagoEm.localeCompare(a.pagoEm),
      ),
      ...totais(l),
    }))
    .sort((a, b) => b.ficou - a.ficou || a.operadoraId.localeCompare(b.operadoraId));
}

/** "2026-11" → "Novembro de 2026". */
export function nomeDoMes(ym: string): string {
  const t = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(`${ym}-15T12:00:00`),
  );
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "2026-11-24" → "24 de nov." */
export const diaCurto = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(
    new Date(`${iso}T12:00:00`),
  );
