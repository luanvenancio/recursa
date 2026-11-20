import type { Afirmacao, Segmento } from "./llm";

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

/** Onde uma regra foi lida: documento público, com página e trecho curto para conferir. */
export type FontePublica = {
  documento: string;
  emissor: string;
  url: string;
  pagina: number;
  trecho: string;
};

export type Clausula = {
  id: string;
  texto: string;
  /**
   * Códigos de glosa a que a cláusula se aplica. Ausente = cláusula geral
   * (vale para qualquer glosa); lista vazia = não se aplica a nenhuma.
   */
  codigosGlosa?: string[];
  /** Presente quando a cláusula espelha uma regra de manual público de operadora. */
  fonte?: FontePublica;
};

export type TipoRegraRecurso =
  | "canal"
  | "versao_tiss"
  | "limite_justificativa"
  | "max_recursos_por_item"
  | "valor_maximo"
  | "novo_recurso_apos_analise"
  | "itens_do_protocolo_juntos"
  | "documentacao"
  | "prazo_resposta";

/** Regra operacional do recurso nesta operadora, com a fonte de onde foi lida. */
export type RegraRecurso = {
  tipo: TipoRegraRecurso;
  texto: string;
  /** Número da regra, quando houver (caracteres, quantidade de recursos, dias). */
  valor?: number;
  fonte: FontePublica;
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
  /** Regras do recurso além do prazo (canal, limites); ausente = contrato não as declara. */
  regrasRecurso?: RegraRecurso[];
};

export type StatusRecurso = "rascunho" | "aprovado" | "enviado" | "respondido";

/** Fato citável (retrato do que o domínio montou) guardado no recurso. */
export type FatoRecurso = {
  tipo: "fato" | "regra" | "clausula";
  id: string;
  descricao: string;
  /** Valores estruturados do fato (ex.: valores em centavos), para a tela conferir sem reler o texto. */
  dados?: Record<string, string | number>;
};

export type Recurso = {
  id: string;
  itemId: string;
  status: StatusRecurso;
  carta: string;
  xml: string;
  afirmacoes: Afirmacao[];
  /**
   * A justificativa em segmentos: a sugerida na geração; depois da aprovação, o texto que a
   * faturista aprovou (e que `carta` e `xml` repetem).
   */
  justificativa?: Segmento[];
  /** Números que a faturista digitou fora de qualquer referência (afirmam algo sem fonte). */
  numerosSemFonte?: string[];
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
