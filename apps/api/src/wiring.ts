import {
  type Clock,
  type IdentificarLote,
  type ItemDemonstrativo,
  type LlmPort,
  type OperadoraPort,
  type PaymentPort,
  type RepositoryPorts,
  type ValidadorXmlPort,
  conciliarLote,
  criarClockFake,
  criarLlmFake,
  criarOperadoraFake,
  criarPaymentFake,
  criarRepositoriosFake,
  gerarDados,
  injetarErros,
  serializarLoteXml,
} from "@recursa/core";
import { criarValidadorXsd } from "./validador-xsd";

/** Lote de exemplo da demo (sintético), pronto para enviar a POST /lotes. */
export type ExemploLote = {
  id: string;
  nome: string;
  descricao: string;
  xml: string;
  demonstrativo: ItemDemonstrativo[];
};

export type Deps = {
  repos: RepositoryPorts;
  clock: Clock;
  llm: LlmPort;
  operadora: OperadoraPort;
  payment: PaymentPort;
  validadorXml: ValidadorXmlPort;
  /** Resolve registroANS para clinica/operadora (demo: operadoras do gerador). */
  identificar: IdentificarLote;
  /** Exemplos para o botão "Carregar exemplo" (válido, erro de schema, erros de contrato). */
  exemplos: ExemploLote[];
  /** Operadoras com contrato: o web mostra o nome a partir do registro ANS do XML. */
  operadoras: { id: string; nome: string; registroANS: string }[];
};

/**
 * Dependências de demo: adapters fake semeados pelo gerador sintético (contratos e
 * lotes já conciliados). Relógio fixo em "último envio + 10 dias" para a fila ser
 * ativa e reproduzível. Nenhum dado real, nenhuma chamada de rede.
 */
export async function criarDepsDemo(
  seed = 42,
  opcoes: { semLotes?: boolean; llm?: LlmPort } = {},
): Promise<Deps> {
  const dados = gerarDados(seed);
  const repos = criarRepositoriosFake({ contratos: dados.contratos });

  const rotulados = injetarErros(dados, seed);
  const escolher = (
    esperado: string,
    mutacao: string | undefined,
    nome: string,
    descricao: string,
    excluir?: string,
  ) => {
    const x = rotulados.find(
      (r) =>
        r.rotulo.esperado === esperado &&
        (mutacao === undefined || r.rotulo.mutacao === mutacao) &&
        r.lote.id !== excluir,
    );
    if (!x) throw new Error(`seed ${seed} não gera o exemplo "${nome}"`);
    const demonstrativo = dados.demonstrativos.find((d) => d.loteId === x.lote.id)?.itens ?? [];
    return { id: x.lote.id, nome, descricao, xml: x.xml, demonstrativo };
  };
  // O lote válido é a versão sem erro do primeiro lote com erro de schema: ele fica fora da
  // fila semeada e é recente o bastante para as glosas ainda estarem no prazo de recurso (as do
  // primeiro lote do gerador já chegam vencidas). O exemplo de schema usa outro lote, para os
  // dois exemplos não mostrarem os mesmos números; recusado no XSD, ele nunca entra na fila.
  const baseValido = escolher("erro_schema", undefined, "Lote válido", "");
  const erros: ExemploLote[] = [
    escolher(
      "erro_schema",
      undefined,
      "Erro de schema",
      "Viola o XSD 4.03.00 da ANS (campo removido, valor trocado ou versão inválida).",
      baseValido.id,
    ),
    escolher(
      "violacao_contrato",
      "prazo_vencido",
      "Prazo de envio vencido",
      "Válido no XSD, mas enviado depois do prazo do contrato.",
    ),
    escolher(
      "violacao_contrato",
      "campo_obrigatorio_ausente",
      "Campo obrigatório ausente",
      "Válido no XSD, mas sem um campo que o contrato da operadora exige.",
    ),
  ];
  const recente = dados.lotes.find((l) => l.id === baseValido.id);
  if (!recente) throw new Error(`seed ${seed} não gera o exemplo "Lote válido"`);
  const exemplos: ExemploLote[] = [
    {
      id: `${recente.id}-sem-erros`,
      nome: "Lote válido",
      descricao: "Passa no XSD e nas regras de contrato; vira glosas na fila.",
      xml: serializarLoteXml(dados, recente),
      demonstrativo: dados.demonstrativos.find((d) => d.loteId === recente.id)?.itens ?? [],
    },
    ...erros,
  ];
  // Lotes que um exemplo pode pôr na fila não são pré-carregados: os itens se repetiriam.
  // Os de prazo e campo ficam de fora também, para a fila semeada não mudar. O de schema não
  // precisa: é recusado no XSD antes de qualquer conferência de lote repetido.
  const reservados = new Set([baseValido.id, ...erros.slice(1).map((e) => e.id)]);

  for (const lote of opcoes.semLotes ? [] : dados.lotes.filter((l) => !reservados.has(l.id))) {
    await repos.lotes.salvar(lote);
    const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
    const r = await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem?.itens ?? [] });
    if (r._tag !== "ok") throw new Error(`seed de demo inválida: ${JSON.stringify(r.erro)}`);
  }
  const ultimoEnvio =
    dados.lotes
      .map((l) => l.dataEnvio)
      .sort()
      .at(-1) ?? "2026-11-01";
  const clock = criarClockFake(`${ultimoEnvio}T12:00:00.000Z`);
  clock.avancarDias(10);
  return {
    repos,
    clock,
    llm: opcoes.llm ?? criarLlmFake(),
    operadora: criarOperadoraFake({ seed }),
    payment: criarPaymentFake(),
    validadorXml: criarValidadorXsd(),
    identificar: (lote) => {
      const op = dados.operadoras.find((o) => o.registroANS === lote.registroANS);
      return op ? { clinicaId: dados.clinica.id, operadoraId: op.id } : null;
    },
    exemplos,
    operadoras: dados.operadoras.map((o) => ({ ...o })),
  };
}
