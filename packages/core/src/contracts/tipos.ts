import type { Afirmacao } from "./llm";

/** Valores monetários em centavos (inteiros). Datas em string ISO (AAAA-MM-DD). */
export type Centavos = number;

export type ItemFaturado = {
  id: string;
  guiaNumero: string;
  codigoProcedimento: string;
  valorFaturado: Centavos;
};

export type Guia = {
  numero: string;
  itens: ItemFaturado[];
  /** Campos da guia já extraídos do XML (nome -> valor), usados nas regras de contrato. */
  campos?: Record<string, string>;
};

export type Lote = {
  id: string;
  clinicaId: string;
  operadoraId: string;
  competencia: string;
  dataEnvio: string;
  guias: Guia[];
};

export type Glosa = {
  itemId: string;
  guiaNumero: string;
  /** Código de glosa da ANS. */
  codigoGlosa: string;
  valorGlosado: Centavos;
};

export type Clausula = {
  id: string;
  texto: string;
  /**
   * Códigos de glosa a que a cláusula se aplica. Ausente = cláusula geral
   * (vale para qualquer glosa); lista vazia = não se aplica a nenhuma.
   */
  codigosGlosa?: string[];
};

export type Contrato = {
  clinicaId: string;
  operadoraId: string;
  prazoEnvioDias: number;
  prazoRecursoDias: number;
  /** Fração entre 0 e 1 cobrada sobre o valor efetivamente pago. */
  taxaExito: number;
  camposObrigatorios: string[];
  clausulas: Clausula[];
};

export type StatusRecurso = "rascunho" | "aprovado" | "enviado" | "respondido";

/** Fato citável (retrato do que o domínio montou) guardado no recurso. */
export type FatoRecurso = {
  tipo: "fato" | "regra" | "clausula";
  id: string;
  descricao: string;
};

export type Recurso = {
  id: string;
  itemId: string;
  status: StatusRecurso;
  carta: string;
  xml: string;
  afirmacoes: Afirmacao[];
  /** Fatos montados pelo domínio no momento da geração (fonte de cada afirmação). */
  fatos?: FatoRecurso[];
  /** Resposta da operadora (status "respondido"). */
  resultado?: "pago" | "negado";
  valorPago?: Centavos;
};

/** Linha do demonstrativo de análise de conta da operadora. */
export type ItemDemonstrativo = {
  guiaNumero: string;
  codigoProcedimento: string;
  valorPago: Centavos;
  /** Código de glosa da ANS; obrigatório quando valorPago < valor faturado. */
  codigoGlosa?: string;
};
