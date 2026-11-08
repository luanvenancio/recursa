import {
  type Clock,
  type LlmPort,
  type OperadoraPort,
  type PaymentPort,
  type RepositoryPorts,
  conciliarLote,
  criarClockFake,
  criarLlmFake,
  criarOperadoraFake,
  criarPaymentFake,
  criarRepositoriosFake,
  gerarDados,
} from "@recursa/core";

export type Deps = {
  repos: RepositoryPorts;
  clock: Clock;
  llm: LlmPort;
  operadora: OperadoraPort;
  payment: PaymentPort;
};

/**
 * Dependências de demo: adapters fake semeados pelo gerador sintético (contratos e
 * lotes já conciliados). Relógio fixo em "último envio + 10 dias" para a fila ser
 * ativa e reproduzível. Nenhum dado real, nenhuma chamada de rede.
 */
export async function criarDepsDemo(seed = 42): Promise<Deps> {
  const dados = gerarDados(seed);
  const repos = criarRepositoriosFake({ contratos: dados.contratos });
  for (const lote of dados.lotes) {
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
    llm: criarLlmFake(),
    operadora: criarOperadoraFake({ seed }),
    payment: criarPaymentFake(),
  };
}
