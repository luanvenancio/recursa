# Contrato T01

**Task**: T01: Spike XSD 4.03.00 valida dentro do Bun (`bun run scripts/spike-xsd.ts`)

**Spec references**
- "Validar lote XML TISS 4.03.00 contra o XSD oficial da ANS."
- Critério 1: "Um lote XML com erro de schema injetado é rejeitado pela validação XSD, com a localização do erro reportada."
- docs/tasks Task 01: script standalone carrega o XSD, valida XML válido (passa) e inválido (falha com mensagem útil); `bun run scripts/spike-xsd.ts` imprime PASS/FAIL para os dois casos e sai com código 0.

**Intent**: provar que xmllint-wasm valida XML TISS contra o XSD 04.03.00 dentro do Bun.

**Scope**: scripts/spike-xsd.ts, scripts/spike-xsd.test.ts, fixtures/tiss/*.xml (2), apps/api/package.json + bun.lock (dep xmllint-wasm). Máx. 6 arquivos de código, ~120 linhas.

**Assertions**
- A1: `validateTissXml(valid-minimal.xml)` => valid true, 0 erros (`bun test scripts`)
- A2: `validateTissXml(invalid-schema.xml)` => valid false, mensagem cita `Padrao`, loc.lineNumber 16 (`bun test scripts`)
- A3: `bun run scripts/spike-xsd.ts` imprime PASS para os dois casos e sai com 0
Testes novos falham hoje (módulo ./spike-xsd inexistente).

**Non-goals**: regras de contrato, integração com core/API, validação de lotes reais, WSDL, assinatura digital.
