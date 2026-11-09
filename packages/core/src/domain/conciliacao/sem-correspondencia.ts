import type { ItemDemonstrativo, Lote } from "../../contracts";

/** Linhas do demonstrativo que não correspondem a nenhum item faturado do lote. */
export function demonstrativoSemCorrespondencia(
  lote: Lote,
  demonstrativo: readonly ItemDemonstrativo[],
): ItemDemonstrativo[] {
  const faturados = new Set(
    lote.guias.flatMap((g) => g.itens.map((i) => `${i.guiaNumero}|${i.codigoProcedimento}`)),
  );
  return demonstrativo.filter((d) => !faturados.has(`${d.guiaNumero}|${d.codigoProcedimento}`));
}
