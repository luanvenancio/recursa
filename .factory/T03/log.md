- Triage GO (chave guia+procedimento e tipo ItemDemonstrativo derivados do spec). Scouts pulados.
- Contrato + teste vermelho confirmado; commit unico no fim (hook rejeita vermelho).
- Implementado domain/conciliacao/conciliar.ts + domain/result.ts + ItemDemonstrativo; bun run check verde (12 testes).
- Review (1 rodada): A1-A7 PASS, sem bugs bloqueantes.

| Assertion | Resultado |
|---|---|
| A1-A4 | PASS |
| A5 | PASS (fraco: so tamanho e categoria) |
| A6 | PASS |
| A7 | PASS |

Open doubts: valorPago > faturado vira pago_integral sem sinalizar excedente; linhas do demonstrativo sem item faturado sao descartadas sem sinal; centavos negativos/nao inteiros nao validados; sem testes para esses casos.
