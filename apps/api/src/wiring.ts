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
  ) => {
    const x = rotulados.find(
      (r) =>
        r.rotulo.esperado === esperado && (mutacao === undefined || r.rotulo.mutacao === mutacao),
    );
    if (!x) throw new Error(`seed ${seed} não gera o exemplo "${nome}"`);
    const demonstrativo = dados.demonstrativos.find((d) => d.loteId === x.lote.id)?.itens ?? [];
    return { id: x.lote.id, nome, descricao, xml: x.xml, demonstrativo };
  };
  const exemplos: ExemploLote[] = [
    escolher(
      "valido",
      undefined,
      "Lote válido",
      "Passa no XSD e nas regras de contrato; vira glosas na fila.",
    ),
    escolher(
      "erro_schema",
      undefined,
      "Erro de schema",
      "Viola o XSD 4.03.00 da ANS (campo removido, valor trocado ou versão inválida).",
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
  // Os lotes de exemplo não são pré-carregados: os ids de item do gerador se repetiriam na fila.
  const reservados = new Set(exemplos.map((e) => e.id));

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
  };
}
