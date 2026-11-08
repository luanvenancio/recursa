- Triage GO (apos divisao da T11). Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado synthetic/{rng,gerador}.ts + testes; troquei sort aleatorio por Fisher-Yates e adicionei teste de distribuicao parametrizavel.
- Review (1 rodada): A1-A6 PASS; seeds 0..300 sem violacoes.

| Assertion | Resultado |
|---|---|
| A1-A6 | PASS |

Open doubts: so o lote 0 de cada operadora tem glosa garantida (distribuicoes customizadas sem glosa podem deixar outros lotes sem); codigos de procedimento/glosa sao plausiveis, nao oficiais; sem XML (T11b) nem erros injetados (T11c).
