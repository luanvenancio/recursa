import type { ItemFila } from "../api";

/** Motivo da glosa em palavras, como a API manda (tabela do domínio); sem texto inventado. */
export const motivoDe = (item: Pick<ItemFila, "codigoGlosa" | "motivoGlosa">) =>
  item.motivoGlosa ?? `Motivo ${item.codigoGlosa}`;
