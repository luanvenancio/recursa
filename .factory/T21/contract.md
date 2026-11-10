# Contrato T21

**Task**: T21: Web — resultado do pagamento e taxa de êxito

**Spec references**
- docs Task 21: "tela que mostra a resposta simulada da operadora e a taxa de êxito cobrada. Pronto quando: valor da taxa bate com `valorPago × taxaDoContrato`. Prova: verificação manual."
- spec "Registro de pagamento e taxa de êxito": "Taxa de êxito é configurável por contrato (clínica × operadora) e incide só sobre o valor efetivamente pago."; "Esse registro fica visível na fila/histórico da clínica."
- spec demo passo 5: "Resultado: operadora simulada responde (pago/negado), sistema registra pagamento e mostra a taxa de êxito cobrada só sobre o valor efetivamente pago."
- spec critério 7: "o valor da taxa de êxito registrado é igual a `valorPago × taxaDoContrato`, usando a taxa do contrato clínica-operadora correspondente, não uma constante global."

**Intent**: a aba Pagamentos mostra o histórico de respostas da operadora e da taxa cobrada, conferindo cada taxa contra o contrato.

**Scope**: packages/core/src/application/{listar-pagamentos.ts,pagamentos.test.ts,index.ts}; apps/api/src/{app.ts,pagamentos.test.ts}; apps/web/src/{api.ts,modelo-pagamentos.ts,modelo-pagamentos.test.ts,Pagamentos.tsx,Recurso.tsx,App.tsx}. ~12 arquivos; lógica ~80 linhas.

**Decisões (minhas)**
- `GET /pagamentos` passa a devolver cada registro enriquecido com `itemId`, `operadoraId` e `resultado` (pago/negado), em ordem de registro. Alteração aditiva (campos novos); os campos antigos seguem iguais. A junção (registro → recurso → item → lote → operadora) é um caso de uso novo `listarPagamentos` na application.
- `modeloPagamentos` (puro, testado): resumo (recursos respondidos, pagos, negados, valor recuperado, taxa de êxito cobrada, fica para a clínica = recuperado − taxa) e linhas com a conta "R$ 1.000,00 × 21% = R$ 210,00" e `confere` (taxaRegistrada == round(valorPago × taxaExito)); linha que não confere é sinalizada em âmbar.
- Para recurso negado (nada pago) a mensagem é "Nada foi pago, então não há taxa de êxito." (corrige a dúvida deixada na T20); `descreverTaxa` compartilhada entre a aba Recurso e a de Pagamentos.
- Tela: cartões de resumo + tabela (recurso, operadora, resposta, valor pago, taxa do contrato, taxa cobrada, conta); botão Atualizar; estados de carregando/erro/vazio.

**Assertions**
- A1 (core): `listarPagamentos` devolve, para cada envio, `itemId`, `operadoraId` (a do lote do item) e `resultado`, na ordem dos envios, com `taxaRegistrada == round(valorPago × taxa do contrato da operadora)`; vazio sem envios
- A2 (API): `GET /pagamentos` após o fluxo gerar → aprovar → enviar traz os campos novos e preserva os antigos
- A3 (modelo): totais, conta formatada, `confere` verdadeiro/falso, mensagem para negado, lista vazia
- A4 (navegador): aba Pagamentos mostra os envios feitos na aba Recurso, com a conta correta e "confere"; resumo bate com a soma
- A5: `bun run check` verde
Testes novos falham hoje (módulo/campos inexistentes).

**Non-goals**: cobrança real (AbacatePay, T15), exportação, filtros, gráficos, polish (T22).
