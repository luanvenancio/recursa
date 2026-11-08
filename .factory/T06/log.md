- T06 triage: NO-GO, spec nao define clausula relevante nem formato dos ids; perguntas em questions.md
- Usuario aprovou as sugestoes de questions.md (clausula relevante via codigosGlosa; ids fato:/regra:/clausula:; montarFatos + existe; tipos em domain/fatos-recurso).
- Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado domain/fatos-recurso/montar-fatos.ts + Clausula.codigosGlosa?; bun run check verde (30 testes). Review (1 rodada): A1-A7 PASS.

| Assertion | Resultado |
|---|---|
| A1-A7 | PASS |

Open doubts: fatos nao deduplicados se violacoes/clausulas vierem repetidas; ramo "item/glosa fora da guia" sem teste; ids com ":" em numero de guia/campo seriam ambiguos.
