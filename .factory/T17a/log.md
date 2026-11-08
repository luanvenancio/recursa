- Triage GO (T17 dividida). Contrato + teste vermelho confirmado (modulos inexistentes); commit unico no fim.
- Implementado apps/api/src/{app,wiring,index}.ts e exports no indice do core. Servidor sobe (bun run apps/api/src/index.ts).
- Review (1 rodada): A1-A4 PASS; criterio 6 verificado. Aplicado: app.onError devolve JSON 500 sem vazar detalhe + testes de corpo vazio/array/null e de excecao inesperada.

| Assertion | Resultado |
|---|---|
| A1-A4 | PASS |

Open doubts: validador-xml-fake exportado pelo core mas nao usado pela API (T17c usara); teste de fluxo depende da seed 42; fallback `dem?.itens ?? []` no wiring esconderia bug de seed; GET /fila ordem por score so verifica nao-crescente.
