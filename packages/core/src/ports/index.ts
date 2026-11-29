import type { Centavos, Contrato, Glosa, Lote, Recurso } from "../contracts";
import type { FatoCitavel } from "../domain/fatos-recurso/montar-fatos";

/** Só tipos e contratos: nenhuma implementação mora aqui (ver adapters/). */

// Schema Zod da saída esperada do LlmPort (definido em contracts, exposto aqui).
export { recursoLlmSaidaSchema } from "../contracts";
export type { RecursoLlmSaida } from "../contracts";

export interface Clock {
  /** Data atual, AAAA-MM-DD. */
  hoje(): string;
  /** Instante atual, ISO 8601. */
  agora(): string;
}

export interface LlmPort {
  /**
   * Redige carta + XML a partir de fatos já decididos pelo domínio. Devolve
   * `unknown` de propósito: a application valida com recursoLlmSaidaSchema
   * antes de qualquer uso.
   */
  redigirRecurso(entrada: { glosa: Glosa; fatos: readonly FatoCitavel[] }): Promise<unknown>;
}

export type ErroValidacaoXml = { mensagem: string; linha: number | null };

export interface ValidadorXmlPort {
  /** Valida o XML do lote contra o XSD oficial da ANS (implementação fora do core). */
  validar(xml: string): Promise<{ valid: boolean; erros: ErroValidacaoXml[] }>;
}

export type DecisaoOperadora = {
  resultado: "pago" | "negado";
  valorPago: Centavos;
};

export interface OperadoraPort {
  /** Decisão imediata e determinística (sem passagem de dias). */
  decidirRecurso(entrada: { recursoId: string; glosa: Glosa }): Promise<DecisaoOperadora>;
}

export type RegistroTaxaExito = {
  recursoId: string;
  valorPago: Centavos;
  /** Taxa do contrato clínica-operadora usada no cálculo. */
  taxaExito: number;
  taxaRegistrada: Centavos;
  /**
   * Dia (AAAA-MM-DD) em que a operadora pagou. A operadora simulada decide no envio, então é
   * o dia do envio (Clock). Opcional: registros anteriores a este campo não têm data.
   */
  pagoEm?: string;
};

export interface PaymentPort {
  registrarTaxaExito(entrada: {
    recursoId: string;
    valorPago: Centavos;
    taxaExito: number;
  }): Promise<RegistroTaxaExito>;
}

export type HistoricoClinicaOperadora = { recursos: number; exitos: number };

/** Persistência; `buscar` devolve null quando não existe. */
export interface RepositoryPorts {
  lotes: {
    salvar(lote: Lote): Promise<void>;
    buscar(id: string): Promise<Lote | null>;
    listar(): Promise<Lote[]>;
  };
  contratos: {
    buscar(clinicaId: string, operadoraId: string): Promise<Contrato | null>;
  };
  glosas: {
    salvar(loteId: string, glosas: readonly Glosa[]): Promise<void>;
    listarPorLote(loteId: string): Promise<Glosa[]>;
    buscarPorItem(itemId: string): Promise<Glosa | null>;
  };
  recursos: {
    salvar(recurso: Recurso): Promise<void>;
    buscar(id: string): Promise<Recurso | null>;
    listar(): Promise<Recurso[]>;
  };
  historico: {
    obter(clinicaId: string, operadoraId: string): Promise<HistoricoClinicaOperadora>;
    /** Quantas vezes o mesmo código de glosa já ocorreu para a clínica-operadora. */
    reincidencias(clinicaId: string, operadoraId: string, codigoGlosa: string): Promise<number>;
  };
  pagamentos: {
    salvar(registro: RegistroTaxaExito): Promise<void>;
    listar(): Promise<RegistroTaxaExito[]>;
  };
}
