/** Recurso já respondido pela operadora (da mesma clínica-operadora). */
export type Respondido = { pago: boolean; codigoGlosa: string };

/**
 * Histórico e reincidência para o score: semente (histórico prévio) + recursos
 * respondidos. Êxito = recurso pago; reincidência = respondidos do mesmo código.
 */
export function derivarHistorico(
  semente: { recursos: number; exitos: number },
  sementeReincidencias: number,
  respondidos: readonly Respondido[],
  codigoGlosa: string,
): { historico: { recursos: number; exitos: number }; reincidencias: number } {
  return {
    historico: {
      recursos: semente.recursos + respondidos.length,
      exitos: semente.exitos + respondidos.filter((r) => r.pago).length,
    },
    reincidencias:
      sementeReincidencias + respondidos.filter((r) => r.codigoGlosa === codigoGlosa).length,
  };
}
