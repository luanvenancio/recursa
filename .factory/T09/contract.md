# Contrato T09

**Task**: T09: Adapter fake — OperadoraPort determinístico

**Spec references**
- docs Task 09: "adapter que decide pago/negado/valor pago de forma determinística e síncrona a partir de regras sintéticas por motivo de glosa (sem simulação de passagem de dias, decisão imediata). Pronto quando: mesma seed/input produz mesma decisão. Prova: bun test packages/core/src/adapters/fake/operadora"
- spec: "OperadoraPort decide pago/negado e valor pago, de forma síncrona e determinística a partir de regras sintéticas."
- ARCHITECTURE: "Fake com regras sintéticas por motivo de glosa + histórico."

**Intent**: `criarOperadoraFake({seed?}): OperadoraPort` determinístico.

**Scope**: adapters/fake/operadora/{operadora-fake.ts,operadora-fake.test.ts}. Máx 2 arquivos, ~100 linhas.

**Decisões (minhas; o spec não fixa as regras)**
- Decisão = f(seed, recursoId, itemId, codigoGlosa) via hash FNV-1a 32 bits → u∈[0,1); pago se u < chance do código.
- Tabela SINTÉTICA {1801: chance 0,8 fração 1; 1705: 0,6 fração 0,5; 1001: 0,2 fração 1}, padrão chance 0,5 fração 1. valorPago = round(valorGlosado × fração); nunca excede valorGlosado.
- negado => valorPago 0; valorGlosado 0 => negado.
- "Histórico" do ARCHITECTURE fica de fora: a entrada do OperadoraPort não o carrega (revisável).

**Assertions**
- A1: mesma seed+entrada => mesma decisão; seeds diferentes mudam resultados em algum recurso
- A2: negado => valorPago 0; pago => 0 < valorPago ≤ valorGlosado
- A3: fração parcial do código 1705 (round(0,5×valor)); código desconhecido usa o padrão
- A4: taxa de pago sobre 1000 recursos fica próxima da chance (1801 ≈ 0,8 ±0,05), mostrando que as regras por motivo valem
- A5: `bun run check` verde
Teste novo falha hoje (módulo inexistente).

**Non-goals**: histórico clínica-operadora, passagem de dias, aleatoriedade real, application.
