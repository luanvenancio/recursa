# Contrato T07

**Task**: T07: Ports — LlmPort, OperadoraPort, PaymentPort, RepositoryPorts, Clock + schema Zod

**Spec references**
- docs Task 07: "declarar LlmPort, OperadoraPort, PaymentPort, RepositoryPorts, Clock em packages/core/src/ports, incluindo o schema Zod da saída esperada do LlmPort. Pronto quando: só tipos/interfaces, nenhuma implementação. Prova: bun run check passa."
- ARCHITECTURE: tabela de ports (responsabilidade de cada um); "ports são async"; Clock fake controlável.
- AGENTS.md: "Toda saída do LlmPort passa por Zod antes de entrar no domínio."
- spec: "OperadoraPort decide pago/negado e valor pago, de forma síncrona e determinística"; taxa de êxito por contrato incide só sobre valor pago.

**Intent**: interfaces dos 5 ports, prontas para os adapters fake (T08-T10) e a application (T13).

**Scope**: packages/core/src/ports/index.ts (+ teste de conformidade ports/ports.test.ts), re-export em packages/core/src/index.ts. Máx 3 arquivos, ~150 linhas.

**Decisões (minhas; o spec só descreve as responsabilidades — revisáveis)**
- Ports são `Promise` (exceto `Clock`, síncrono); "síncrona" do spec = sem passagem de dias.
- `LlmPort.redigirRecurso({glosa, fatos}) => Promise<unknown>`: a application valida com `recursoLlmSaidaSchema` (re-exportado de contracts por ports).
- `OperadoraPort.decidirRecurso({recursoId, glosa}) => Promise<{resultado:"pago"|"negado", valorPago}>`.
- `PaymentPort.registrarTaxaExito({recursoId, valorPago, taxaExito}) => Promise<{recursoId, valorPago, taxaExito, taxaRegistrada}>` (taxa vem do contrato, não constante global).
- `RepositoryPorts` = {lotes, contratos, glosas, recursos, historico, pagamentos}; busca devolve `null` se ausente.
- `Clock`: `hoje()` (AAAA-MM-DD) e `agora()` (ISO).

**Assertions**
- A1: `recursoLlmSaidaSchema` acessível por `ports` e valida saída correta
- A2: objetos em memória tipados como cada port compilam e funcionam via a interface (typecheck do teste + runtime)
- A3: `ports/index.ts` não contém implementação (só tipos + re-export do schema)
- A4: `bun run check` verde (fronteiras de camada)
Teste novo falha hoje (módulo inexistente).

**Non-goals**: adapters, application, regras de negócio, Postgres/AbacatePay.
