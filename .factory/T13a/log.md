- Triage GO (T13 dividida). Contrato + teste vermelho confirmado; commit unico no fim.
- Implementado ValidadorXmlPort (+fake), validarLote, conciliarLote.
- Review (1 rodada): A1-A6 PASS. Aplicado: (1) regra "quais itens viram Glosa" movida p/ domain/conciliacao/derivar-glosas.ts (+teste); (2) premissa errada sobre depcruise corrigida: ele exclui .test.ts, entao testes voltaram para application/ (prova `bun test packages/core/src/application`, como na doc) e o contrato foi corrigido.

| Assertion | Resultado |
|---|---|
| A1-A6 | PASS |

Open doubts: lote rejeitado nao deixa rastro (T13b-d devem saber); com contrato inexistente os erros de XSD nao sao reportados; `detalhe: unknown` em ErroApp.dominio e solto; `aceito` e calculado na application (trivial).
