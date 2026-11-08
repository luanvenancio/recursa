- Triage GO (T13 dividida). Contrato + testes vermelhos (modulos inexistentes); commit unico no fim.
- Implementado application/gerar-recurso.ts + domain/fatos-recurso/fontes.ts; erros novos em ErroApp.
- Review (1 rodada): A1-A6 PASS. Aplicado: id errado em lote_nao_encontrado corrigido (item sem lote vira glosa_nao_encontrada), casts e guarda inalcancavel removidos.

| Assertion | Resultado |
|---|---|
| A1-A6 | PASS |

Open doubts: checagem de duplicidade (listar + salvar) nao e atomica — adapters reais precisam de unique em itemId; rec-<itemId> assume itemId unico entre lotes; XML do recurso e simplificado (T08).
