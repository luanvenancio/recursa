/**
 * PROTÓTIPO (/lab/versoes). A conta do item (faturado, pago, glosado), lida dos fatos que o
 * domínio montou.
 */
/** A conta do item, em centavos: o que a clínica faturou, o que a operadora pagou e o glosado. */
export type ContaDoItem = { faturado: number; pago: number; glosado: number };

type FatoComDados = {
  id: string;
  dados?: Record<string, string | number> | undefined;
};

/** Lê a conta do fato da glosa. Nulo quando o recurso é anterior aos dados do fato. */
export function contaDoItem(fatos: readonly FatoComDados[]): ContaDoItem | null {
  const d = fatos.find((f) => f.id.startsWith("fato:glosa:"))?.dados;
  if (!d) return null;
  const faturado = Number(d.valorFaturado);
  const pago = Number(d.valorPagoDemonstrativo);
  const glosado = Number(d.valorGlosado);
  return [faturado, pago, glosado].some(Number.isNaN) ? null : { faturado, pago, glosado };
}
