import type { PaymentPort } from "../../ports";

/**
 * PaymentPort em memória: só calcula a taxa de êxito sobre o valor pago, usando
 * a taxa do contrato recebida (nunca uma constante global). Persistir o
 * registro é papel de RepositoryPorts.pagamentos.
 */
export function criarPaymentFake(): PaymentPort {
  return {
    async registrarTaxaExito({ recursoId, valorPago, taxaExito }) {
      if (!Number.isFinite(valorPago) || valorPago < 0) {
        throw new Error(`valorPago inválido: ${valorPago}`);
      }
      if (!Number.isFinite(taxaExito) || taxaExito < 0 || taxaExito > 1) {
        throw new Error(`taxaExito inválida: ${taxaExito}`);
      }
      return { recursoId, valorPago, taxaExito, taxaRegistrada: Math.round(valorPago * taxaExito) };
    },
  };
}
