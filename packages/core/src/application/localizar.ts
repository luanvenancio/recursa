import type { Guia, ItemFaturado, Lote } from "../contracts";

/** Localiza lote, guia e item faturado a partir do id do item. */
export function localizarItem(
  lotes: readonly Lote[],
  itemId: string,
): { lote: Lote; guia: Guia; item: ItemFaturado } | undefined {
  for (const lote of lotes) {
    for (const guia of lote.guias) {
      const item = guia.itens.find((i) => i.id === itemId);
      if (item) return { lote, guia, item };
    }
  }
  return undefined;
}
