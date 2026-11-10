- Triage GO (spec fixa a regra da taxa e que o registro fica visivel; apresentacao e decisao minha, registrada). Contrato + testes vermelhos (modulo/campos inexistentes); commit unico no fim.
- Implementado application/listar-pagamentos.ts, GET /pagamentos enriquecido (aditivo), modelo-pagamentos.ts, Pagamentos.tsx, aba habilitada; descreverTaxa compartilhada com a aba Recurso (corrige a duvida da T20 sobre recurso negado).
- Navegador (A4): 6 recursos enviados de 2 operadoras (Gama 21%, Beta 24%); contas conferem (R$ 328,00 x 21% = R$ 68,88; R$ 387,00 x 21% = R$ 81,27); resumo: R$ 715,00 recuperados, R$ 150,15 de taxa, R$ 564,85 para a clinica; nenhuma linha "nao confere".
- Review (1 rodada): A1, A2, A3, A5 PASS. Aplicado: percentual com uma casa decimal quando a taxa nao e inteira (12,5%) + teste.

| Assertion | Resultado |
|---|---|
| A1, A2, A3, A5 | PASS |
| A4 (navegador) | PASS |

Open doubts: o modelo deriva "resultado" de valorPago>0 e ignora o campo resultado da API (campo sem uso na UI); key=recursoId assume um envio por recurso; sem atualizacao automatica entre abas (usa Atualizar); `confere` usa a mesma formula do PaymentPort fake (um PaymentPort real com outro arredondamento seria sinalizado).
