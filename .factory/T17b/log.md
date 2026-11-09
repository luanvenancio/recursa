- Triage GO (T17 dividida). Contrato + teste vermelho confirmado; commit unico no fim. Dependencia fast-xml-parser instalada em packages/core (aprovada no AGENTS.md).
- Implementado domain/lote-xml/parse-lote.ts (parseLoteXml + paraLote).
- Review (1 rodada): A1-A4 PASS. Aplicado: parser.parse em try/catch -> xml_malformado (proto, aninhamento, entidades externas lancavam), DOCTYPE/ENTITY rejeitados, sequencialItem repetido -> estrutura_invalida, guiaNumero em valor_invalido; testes de entrada hostil e de dinheiro.

| Assertion | Resultado |
|---|---|
| A1-A4 | PASS |

Open doubts: sem limite de tamanho de entrada (cabe ao HTTP); "0.5" aceito como 50 centavos; quantidade 0 aceita; estrutura_invalida so tem texto livre (sem guia/campo estruturados); competencia vem da dataExecucao do primeiro procedimento.
