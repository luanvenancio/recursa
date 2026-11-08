- Triage GO (T11 dividida). Contrato escrito; teste vermelho confirmado (modulo inexistente); commit unico no fim.
- Iteracao contra o validador: nomeBeneficiario/nomeContratado nao existem no XSD 4.03.00 (retirados na 4.00.00), removidos. Lint (template literal) e timeout do teste (60s) corrigidos.
- Review (1 rodada): A1-A4 PASS; revisor validou seeds 0..12 (94 lotes) e confirmou que o teste nao e vacuo (XML quebrado e rejeitado).

| Assertion | Resultado |
|---|---|
| A1-A4 | PASS |

Open doubts: validacao XSD lenta (~0.4s/lote), por isso o teste usa 3 seeds; guia sem campos.numeroCarteira emite campo vazio; numeroGuiaPrestador pode passar de 20 chars com ids de operadora maiores; scripts/spike-xsd.ts teve uma linha reformatada pelo biome (so formatacao).
