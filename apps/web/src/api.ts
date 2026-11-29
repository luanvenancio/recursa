/**
 * Tipos das respostas da API e cliente `fetch`. A web não importa `packages/core`
 * (regra de camadas): os tipos abaixo espelham o contrato HTTP de `apps/api`.
 */

export type ErroXsd = { mensagem: string; linha: number | null };
export type RegraContrato = "prazo_envio" | "campo_obrigatorio";
export type Violacao = {
  regra: RegraContrato;
  guiaNumero?: string;
  campo?: string;
  detalhe: string;
};
export type ErroLeitura = {
  tipo: "xml_malformado" | "estrutura_invalida" | "valor_invalido";
  detalhe?: string;
  campo?: string;
  valor?: string;
  guiaNumero?: string;
};
export type ItemDemonstrativo = {
  guiaNumero: string;
  codigoProcedimento: string;
  valorPago: number;
  codigoGlosa?: string;
};
export type ItemConciliado = {
  itemId: string;
  categoria: "pago_integral" | "pago_parcial" | "glosado_integral" | "nao_encontrado";
};
export type ResultadoLote = {
  aceito: boolean;
  xsd: { valid: boolean; erros: ErroXsd[] };
  violacoes: Violacao[];
  leitura?: ErroLeitura;
  lote?: { id: string; competencia: string; dataEnvio: string };
  conciliacao?: {
    itens: ItemConciliado[];
    glosas: { itemId: string }[];
    demonstrativoSemCorrespondencia: ItemDemonstrativo[];
  };
};
export type ExemploLote = {
  id: string;
  nome: string;
  descricao: string;
  xml: string;
  demonstrativo: ItemDemonstrativo[];
};
/** Trecho da justificativa: texto livre ou referência a um fato que o domínio montou. */
export type Segmento =
  | { tipo: "texto"; texto: string }
  | { tipo: "ref"; fonteId: string; texto: string };
export type ItemFila = {
  itemId: string;
  loteId: string;
  operadoraId: string;
  guiaNumero: string;
  codigoGlosa: string;
  /** Motivo em palavras, da tabela do domínio; ausente se o código não está nela. */
  motivoGlosa?: string;
  valorGlosado: number;
  chance: number;
  urgencia: number;
  score: number;
  /** Dias até o fim do prazo de recurso; negativo = vencido. */
  diasRestantes: number;
  /** Taxa de êxito do contrato (fração cobrada só sobre o valor pago). */
  taxaExito: number;
  /** valorGlosado × chance, em centavos. */
  retornoEsperado: number;
  recomendacao: "vale" | "nao_compensa";
};
export type GrupoFila = { itens: number; valor: number; retornoEsperado: number };
export type ResumoFila = {
  corte: number;
  janelaDias: number;
  vencendo: { itens: number; valor: number };
  vale: GrupoFila;
  naoCompensa: GrupoFila;
  estimativa: number;
};
export type Fila = { ativa: ItemFila[]; expirados: ItemFila[]; resumo: ResumoFila };
export type Checagem = {
  id: string;
  rotulo?: string;
  ok: boolean;
  detalhe: string;
  comoCorrigir?: string;
  fonte?: { documento: string; url: string; pagina?: number; trecho?: string };
  dados?: Record<string, string | number>;
};
export type ChecagensRecurso = { recursoId: string; checagens: Checagem[]; todasOk: boolean };
export type Recurso = {
  id: string;
  itemId: string;
  status: "rascunho" | "aprovado" | "enviado" | "respondido";
  carta: string;
  xml: string;
  afirmacoes: { texto: string; fontes: { tipo: "fato" | "regra" | "clausula"; id: string }[] }[];
  /** A justificativa em segmentos: a sugerida; depois de aprovada, a que a faturista aprovou. */
  justificativa: Segmento[];
  /** Números digitados fora de referência na justificativa aprovada. */
  numerosSemFonte?: string[];
  /** Fatos montados pelo domínio na geração (descrição de cada fonte citada). */
  fatos?: {
    tipo: "fato" | "regra" | "clausula";
    id: string;
    descricao: string;
    /** Valores do fato, em centavos quando monetários (ex.: conta faturado − pago = glosado). */
    dados?: Record<string, string | number>;
  }[];
  resultado?: "pago" | "negado";
  valorPago?: number;
};
/** Registro de taxa de êxito enriquecido pela API (item, operadora, resposta). */
export type PagamentoDetalhado = RegistroPagamento & {
  itemId: string | null;
  operadoraId: string | null;
  resultado: "pago" | "negado" | null;
  guiaNumero?: string | null;
  codigoGlosa?: string | null;
  motivoGlosa?: string | null;
};
export type RegistroPagamento = {
  recursoId: string;
  valorPago: number;
  taxaExito: number;
  taxaRegistrada: number;
  /** Dia (AAAA-MM-DD) em que a operadora pagou; registros antigos não têm. */
  pagoEm?: string;
};

/** Erro da API (`{erro: {...}}`) ou local (`rede`, `resposta_invalida`). */
export type ErroApi = { tipo: string; [campo: string]: unknown };
export type RespostaApi<T> =
  | { ok: true; status: number; dados: T }
  | { ok: false; status: number; erro: ErroApi };

/** O mínimo de `fetch` que o cliente usa (facilita injetar um fake). */
export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export type Cliente = ReturnType<typeof criarCliente>;

/** Cliente tipado: nunca lança; falhas viram `{ok:false}`. `fetch` é injetável para teste. */
export function criarCliente(fetchImpl: FetchFn = (url, init) => fetch(url, init), base = "/api") {
  async function chamar<T>(
    caminho: string,
    metodo: "GET" | "POST",
    corpo?: unknown,
    aceitar?: (json: unknown, status: number) => boolean,
  ): Promise<RespostaApi<T>> {
    let resposta: Response;
    try {
      resposta = await fetchImpl(`${base.replace(/\/+$/, "")}${caminho}`, {
        method: metodo,
        ...(corpo !== undefined
          ? { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }
          : {}),
      });
    } catch {
      return { ok: false, status: 0, erro: { tipo: "rede" } };
    }
    let json: unknown;
    try {
      json = await resposta.json();
    } catch {
      // 5xx sem JSON costuma ser o proxy sem a API atrás: tratar como falha de rede.
      return {
        ok: false,
        status: resposta.status,
        erro: { tipo: resposta.status >= 500 ? "rede" : "resposta_invalida" },
      };
    }
    const objeto = (typeof json === "object" && json !== null ? json : {}) as Record<
      string,
      unknown
    >;
    if (resposta.ok || aceitar?.(json, resposta.status))
      return { ok: true, status: resposta.status, dados: json as T };
    const erro = objeto.erro;
    return {
      ok: false,
      status: resposta.status,
      erro:
        typeof erro === "object" && erro !== null && typeof (erro as ErroApi).tipo === "string"
          ? (erro as ErroApi)
          : { tipo: "resposta_invalida" },
    };
  }

  const id = encodeURIComponent;
  return {
    saude: () => chamar<{ status: string }>("/health", "GET"),
    exemplos: () => chamar<{ exemplos: ExemploLote[] }>("/demo/lotes", "GET"),
    /** Operadoras com contrato: o painel de importar mostra o nome pelo registro ANS. */
    operadoras: () =>
      chamar<{ operadoras: { id: string; nome: string; registroANS: string }[] }>(
        "/operadoras",
        "GET",
      ),
    fila: (corte?: number) =>
      chamar<Fila>(corte === undefined ? "/fila" : `/fila?corte=${corte}`, "GET"),
    checagens: (recursoId: string) =>
      chamar<ChecagensRecurso>(`/recursos/${id(recursoId)}/checagens`, "GET"),
    /** Só existe na API de demo: devolve fila, recursos e pagamentos ao estado inicial. */
    reiniciarDemo: () => chamar<{ status: string }>("/demo/reset", "POST"),
    recursos: () => chamar<{ recursos: Recurso[] }>("/recursos", "GET"),
    pagamentos: () => chamar<{ pagamentos: PagamentoDetalhado[] }>("/pagamentos", "GET"),
    /** Rejeição do lote (422 com `aceito:false`) é um resultado válido, não erro. */
    enviarLote: (xml: string, demonstrativo: ItemDemonstrativo[]) =>
      chamar<ResultadoLote>("/lotes", "POST", { xml, demonstrativo }, (j, status) => {
        if (status !== 422) return false;
        return (
          typeof j === "object" && j !== null && typeof (j as ResultadoLote).aceito === "boolean"
        );
      }),
    gerarRecurso: (itemId: string) => chamar<Recurso>("/recursos", "POST", { itemId }),
    /** Com `justificativa`, aprova o texto editado: é ele que a API grava e envia. */
    aprovarRecurso: (recursoId: string, justificativa?: Segmento[]) =>
      chamar<Recurso>(
        `/recursos/${id(recursoId)}/aprovar`,
        "POST",
        justificativa ? { justificativa } : undefined,
      ),
    enviarRecurso: (recursoId: string) =>
      chamar<{ recurso: Recurso; registro: RegistroPagamento }>(
        `/recursos/${id(recursoId)}/enviar`,
        "POST",
      ),
  };
}
