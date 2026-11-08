- T05 triage: NO-GO, spec nao define data-base do prazo nem representacao de campos da guia; perguntas em questions.md
- Usuario aprovou as sugestoes de questions.md (data-base = fim da competencia + prazoEnvioDias; Guia.campos opcional; Violacao{regra,guiaNumero?,campo?,detalhe}).
- Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado domain/validacao-contrato/validar.ts; review (1 rodada) A1-A5 PASS. Bug de chave de prototipo ("constructor") apontado pelo revisor corrigido com Object.hasOwn + teste novo.

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS |

Open doubts: prazoEnvioDias NaN/Infinity nao validado (Contrato sem schema Zod); localizacao e por guia/campo, nao linha do XML.
