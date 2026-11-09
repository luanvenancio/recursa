- Triage GO (task criada na divisao da T18). Contrato + testes vermelhos (rota inexistente); commit unico no fim.
- Implementado exemplos no wiring (4 lotes do gerador) e GET /demo/lotes; lotes de exemplo reservados (nao pre-carregados) para evitar itemId duplicado na fila.
- Review (1 rodada): A1-A4 PASS; seeds 0..20 nao lancam; ids unicos e estaveis.

| Assertion | Resultado |
|---|---|
| A1-A4 | PASS |

Open doubts: com seeds 2, 3, 6, 8, 9 a demo pre-carregada fica com 1 operadora na fila (seed padrao 42 mantem 2+); a escolha do seed e da demo, nao ha garantia generica.
