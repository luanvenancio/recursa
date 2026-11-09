import type { ItemDemonstrativo } from "./api";

export type LeituraDemonstrativo =
  | { ok: true; itens: ItemDemonstrativo[] }
  | { ok: false; mensagem: string };

/**
 * Valida no navegador o JSON do demonstrativo antes de enviar: lista de
 * { guiaNumero, codigoProcedimento, valorPago (centavos inteiros ≥ 0), codigoGlosa? }.
 */
export function lerDemonstrativo(texto: string): LeituraDemonstrativo {
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    return { ok: false, mensagem: "O arquivo não é um JSON válido." };
  }
  if (!Array.isArray(json)) {
    return { ok: false, mensagem: "O demonstrativo deve ser uma lista de itens." };
  }
  const itens: ItemDemonstrativo[] = [];
  for (const [i, bruto] of json.entries()) {
    const n = i + 1;
    if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) {
      return { ok: false, mensagem: `item ${n}: deve ser um objeto.` };
    }
    const o = bruto as Record<string, unknown>;
    if (typeof o.guiaNumero !== "string" || o.guiaNumero === "") {
      return { ok: false, mensagem: `item ${n}: guiaNumero é obrigatório (texto).` };
    }
    if (typeof o.codigoProcedimento !== "string" || o.codigoProcedimento === "") {
      return { ok: false, mensagem: `item ${n}: codigoProcedimento é obrigatório (texto).` };
    }
    if (typeof o.valorPago !== "number" || !Number.isInteger(o.valorPago) || o.valorPago < 0) {
      return {
        ok: false,
        mensagem: `item ${n}: valorPago deve ser um número inteiro de centavos, zero ou maior.`,
      };
    }
    if (
      o.codigoGlosa !== undefined &&
      (typeof o.codigoGlosa !== "string" || o.codigoGlosa === "")
    ) {
      return { ok: false, mensagem: `item ${n}: codigoGlosa, se informado, deve ser texto.` };
    }
    itens.push({
      guiaNumero: o.guiaNumero,
      codigoProcedimento: o.codigoProcedimento,
      valorPago: o.valorPago,
      ...(typeof o.codigoGlosa === "string" ? { codigoGlosa: o.codigoGlosa } : {}),
    });
  }
  return { ok: true, itens };
}
