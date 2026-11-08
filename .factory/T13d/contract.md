# Contrato T13d

**Task**: T13d: Application — aprovarRecurso e enviarRecurso (OperadoraPort, PaymentPort, taxa)

**Spec references**
- docs Task 13d: "`aprovarRecurso` e `enviarRecurso` (só envia recurso aprovado — critério 6). O envio chama o `OperadoraPort`, grava o resultado no recurso (status `respondido`) e chama o `PaymentPort.registrarTaxaExito` com a taxa do contrato, persistindo o retorno uma única vez com `pagamentos.salvar`. Pronto quando: `taxaRegistrada == valorPago × taxaDoContrato` usando o contrato clínica-operadora correspondente (critério 7); recurso não aprovado não é enviado."
- spec critério 6: "Um recurso não pode ser 'enviado' sem aprovação explícita da faturista."
- spec critério 7: "o valor da taxa de êxito registrado é igual a valorPago × taxaDoContrato, usando a taxa do contrato clínica-operadora correspondente, não uma constante global."
- spec: "OperadoraPort decide pago/negado e valor pago, de forma síncrona e determinística"; "Esse registro fica visível na fila/histórico da clínica"; "Nunca envio real a operadora de verdade."

**Intent**: transições rascunho → aprovado (aprovarRecurso) e aprovado → respondido (enviarRecurso, simulado).

**Scope**: application/{localizar.ts,aprovar-enviar.ts,envio.test.ts,erros.ts,index.ts,gerar-recurso.ts (refator para usar localizar)}. ~6 arquivos, ~190 linhas.

**Decisões (minhas)**
- Envio vai direto a `respondido` (a decisão da operadora é imediata; `enviado` não é persistido).
- Recurso negado também registra pagamento, com `valorPago` 0 e taxa 0 (o registro fica visível no histórico).
- Ordem de persistência: recurso respondido primeiro, depois o pagamento; tudo é calculado antes de gravar, então falha do OperadoraPort/PaymentPort não grava nada. Falha entre os dois `salvar` deixaria o recurso respondido sem pagamento (não há transação nos ports; adapters reais precisam tratar).
- Erros novos: `recurso_nao_encontrado`, `estado_invalido {recursoId, status, esperado}`.
- A busca lote/guia/item é extraída de `gerarRecurso` para `localizar.ts` (reuso).

**Assertions**
- A1: `aprovarRecurso` leva rascunho → aprovado e persiste; segunda aprovação => `estado_invalido`; recurso inexistente => `recurso_nao_encontrado`
- A2 (critério 6): `enviarRecurso` em rascunho => `estado_invalido`, OperadoraPort e PaymentPort não são chamados, nada em `pagamentos`
- A3 (critério 7): ao enviar vários recursos de ≥2 operadoras com taxas diferentes, `taxaRegistrada == round(valorPago × taxa do contrato da operadora do item)`; o recurso vira `respondido` com `resultado` e `valorPago`
- A4: pelo menos um negado: pagamento registrado com valor 0 e taxa 0; há pelo menos um pago com taxa > 0
- A5: falha do OperadoraPort => `falha_port`, recurso continua aprovado, nenhum pagamento
- A6: um pagamento por envio; segundo envio do mesmo recurso => `estado_invalido` sem duplicar pagamento
- A7: `bun run check` verde
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: HTTP, envio real, cobrança real (AbacatePay), aprovação em lote.
