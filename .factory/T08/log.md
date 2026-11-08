- Triage GO sem perguntas (spec/docs fixam o comportamento; template e decisao minha, registrada no contrato).
- Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado adapters/fake/llm/llm-fake.ts. Removi da carta uma frase factual sem fonte (criterio 5).
- Review (1 rodada): A1-A5 PASS. Apliquei: <glosa> do XML agora vem do fato citado (fato:glosa:<itemId>) com atributo fonte, omitida se o fato nao foi recebido; caracteres de controle removidos do XML (sem biome-ignore: usei filtro por codigo de char).

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS |

Open doubts: XML e simplificado, nao e XML TISS de recurso de glosa validado por XSD; sem teste de estrutura XML completa.
