import type { Fila, ItemFila, PagamentoDetalhado } from "../api";

/**
 * PROTÓTIPO (/lab, descartável). Onde está o dinheiro das glosas:
 *  - recuperado: o que as operadoras já pagaram nos recursos;
 *  - emJogo: glosas ainda dentro do prazo e sem recurso;
 *  - perdido: prazo vencido, mais o que a operadora negou ou pagou a menos.
 *
 * `valoresIniciais` guarda o valor glosado de cada item visto na fila (item com recurso
 * sai da fila, e sem esse valor não dá para saber quanto foi negado).
 */
export type Dinheiro = {
  recuperado: number;
  emJogo: number;
  perdido: number;
  total: number;
  taxa: number;
  fica: number;
  expirados: { itens: number; valor: number };
  proxima: ItemFila | null;
};

export function calcularDinheiro(
  fila: Fila,
  pagamentos: readonly PagamentoDetalhado[],
  valoresIniciais: ReadonlyMap<string, number>,
): Dinheiro {
  const soma = (xs: readonly ItemFila[]) => xs.reduce((s, i) => s + i.valorGlosado, 0);
  const emJogo = soma(fila.ativa);
  const expirados = { itens: fila.expirados.length, valor: soma(fila.expirados) };
  const recuperado = pagamentos.reduce((s, p) => s + p.valorPago, 0);
  const taxa = pagamentos.reduce((s, p) => s + p.taxaRegistrada, 0);
  const aMenos = pagamentos.reduce((s, p) => {
    const inicial = p.itemId === null ? undefined : valoresIniciais.get(p.itemId);
    return inicial === undefined ? s : s + Math.max(0, inicial - p.valorPago);
  }, 0);
  const perdido = expirados.valor + aMenos;
  return {
    recuperado,
    emJogo,
    perdido,
    total: recuperado + emJogo + perdido,
    taxa,
    fica: recuperado - taxa,
    expirados,
    proxima: fila.ativa[0] ?? null,
  };
}

/** Fatia de cada parte na barra, em %, com um mínimo visível para o que não é zero. */
export function fatias(d: Pick<Dinheiro, "recuperado" | "emJogo" | "perdido" | "total">) {
  if (d.total <= 0) return { recuperado: 0, emJogo: 0, perdido: 0 };
  const pct = (v: number) => (v <= 0 ? 0 : Math.max(1.5, (v / d.total) * 100));
  return { recuperado: pct(d.recuperado), emJogo: pct(d.emJogo), perdido: pct(d.perdido) };
}
