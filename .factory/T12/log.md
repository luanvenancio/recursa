- Triage GO. Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado scripts/medir-precisao.ts (medir/formatar/perfeito + CLI). Bug proprio corrigido antes do review: parse de N ignorava o argumento.
- Review (1 rodada): A1-A5 PASS. Bug medio apontado e corrigido: N invalido (abc/0/-1) passava vazio com exit 0 -> agora exit 2; `perfeito` falha sem seeds; --out sem valor -> exit 2; item previsto sem gabarito conta como FP.
- Medicao real (5 seeds): XSD, contrato (lote e violacao) e conciliacao 100% precisao/recall.

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS |

Open doubts: relatorio so e escrito com --out (spec fala em "publicado nos resultados do repositorio": decidir pasta/commit); stub do teste le as mesmas marcas das mutacoes (so valida a matematica; a verificacao XSD real e a execucao do CLI).
