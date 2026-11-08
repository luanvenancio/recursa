- T04 triage: NO-GO, spec nao define numeros nem direcao da urgencia; perguntas em questions.md
- Usuario aprovou as sugestoes de questions.md (urgencia crescente, chance = base x Laplace x penalidade, desempate itemId). Tabela base sintetica {1801,1705,1001}, padrao 0,5.
- Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado domain/fila/score.ts; review (1 rodada) A1-A6 PASS; apliquei o hardening de NaN/Infinity sugerido (teste adicionado ao arquivo novo).

| Assertion | Resultado |
|---|---|
| A1-A6 | PASS |

Open doubts: tabela BASE_MOTIVO e pesos sao sinteticos (hipotese a validar em entrevista); recursos/exitos/reincidencias nao inteiros sao aceitos.
