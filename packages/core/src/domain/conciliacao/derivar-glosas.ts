import type { Glosa } from "../../contracts";
import type { ItemConciliado } from "./conciliar";

/** Glosas = itens pagos parcialmente ou glosados por inteiro (com código ANS). */
export function derivarGlosas(itens: readonly ItemConciliado[]): Glosa[] {
  const glosas: Glosa[] = [];
  for (const i of itens) {
    if ((i.categoria === "pago_parcial" || i.categoria === "glosado_integral") && i.codigoGlosa) {
      glosas.push({
        itemId: i.itemId,
        guiaNumero: i.guiaNumero,
        codigoGlosa: i.codigoGlosa,
        valorGlosado: i.valorGlosado,
      });
    }
  }
  return glosas;
}
