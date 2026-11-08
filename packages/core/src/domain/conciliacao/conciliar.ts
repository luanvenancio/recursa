import type { Centavos, ItemDemonstrativo, Lote } from "../../contracts";
import { type Result, erro, ok } from "../result";

export type CategoriaConciliacao =
  | "pago_integral"
  | "pago_parcial"
  | "glosado_integral"
  | "nao_encontrado";

export type ItemConciliado = {
  itemId: string;
  guiaNumero: string;
  categoria: CategoriaConciliacao;
  valorFaturado: Centavos;
  valorPago: Centavos;
  valorGlosado: Centavos;
  /** Presente quando há glosa (pago_parcial e glosado_integral). */
  codigoGlosa?: string;
};

export type ErroConciliacao =
  | { tipo: "item_faturado_duplicado"; guiaNumero: string; codigoProcedimento: string }
  | { tipo: "demonstrativo_duplicado"; guiaNumero: string; codigoProcedimento: string }
  | { tipo: "glosa_sem_codigo"; itemId: string; guiaNumero: string };

const chave = (guiaNumero: string, codigoProcedimento: string) =>
  `${guiaNumero}|${codigoProcedimento}`;

export function conciliar(
  lote: Lote,
  demonstrativo: readonly ItemDemonstrativo[],
): Result<ItemConciliado[], ErroConciliacao> {
  const porChave = new Map<string, ItemDemonstrativo>();
  for (const d of demonstrativo) {
    const k = chave(d.guiaNumero, d.codigoProcedimento);
    if (porChave.has(k)) {
      return erro({
        tipo: "demonstrativo_duplicado",
        guiaNumero: d.guiaNumero,
        codigoProcedimento: d.codigoProcedimento,
      });
    }
    porChave.set(k, d);
  }

  const vistos = new Set<string>();
  const saida: ItemConciliado[] = [];
  for (const guia of lote.guias) {
    for (const item of guia.itens) {
      const k = chave(item.guiaNumero, item.codigoProcedimento);
      if (vistos.has(k)) {
        return erro({
          tipo: "item_faturado_duplicado",
          guiaNumero: item.guiaNumero,
          codigoProcedimento: item.codigoProcedimento,
        });
      }
      vistos.add(k);

      const base = {
        itemId: item.id,
        guiaNumero: item.guiaNumero,
        valorFaturado: item.valorFaturado,
      };
      const d = porChave.get(k);
      if (!d) {
        saida.push({ ...base, categoria: "nao_encontrado", valorPago: 0, valorGlosado: 0 });
        continue;
      }
      if (d.valorPago >= item.valorFaturado) {
        saida.push({
          ...base,
          categoria: "pago_integral",
          valorPago: d.valorPago,
          valorGlosado: 0,
        });
        continue;
      }
      if (!d.codigoGlosa) {
        return erro({ tipo: "glosa_sem_codigo", itemId: item.id, guiaNumero: item.guiaNumero });
      }
      saida.push({
        ...base,
        categoria: d.valorPago === 0 ? "glosado_integral" : "pago_parcial",
        valorPago: d.valorPago,
        valorGlosado: item.valorFaturado - d.valorPago,
        codigoGlosa: d.codigoGlosa,
      });
    }
  }
  return ok(saida);
}
