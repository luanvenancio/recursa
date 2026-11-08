# Spec MVP — Recursa

## Objetivo

Reduzir o tempo e aumentar a taxa de recuperação de valores glosados por
operadoras de saúde, para clínicas médias que não têm equipe dedicada a
recurso de glosa. O sistema valida, concilia, prioriza e redige recursos de
glosa, mantendo a faturista no controle da decisão final.

## Usuário

Faturista de clínica média (não tem autorização sem revisão de cliente real
— ver Hipóteses). Hoje recebe o demonstrativo de análise de conta da
operadora, concilia manualmente contra o que faturou, e decide
manualmente (ou nem decide) quais glosas vale a pena recorrer, porque não
tem tempo de analisar todas.

## Roteiro da demo (3 min)

1. (0:00–0:20) Problema: mostrar um demonstrativo de análise de conta real
   (sintético) com glosas e dizer o custo de não recorrer.
2. (0:20–0:50) Upload do lote XML TISS 4.03.00 + demonstrativo. Sistema
   valida contra XSD da ANS e contra regras de contrato, mostra erros se
   houver (usar um lote com erro injetado para provar a validação).
3. (0:50–1:30) Conciliação automática faturado × glosado, item a item.
   Mostrar a fila de recurso ordenada por valor × chance × dias até o
   prazo, com pelo menos 2 operadoras diferentes na fila.
4. (1:30–2:20) Abrir um item da fila: ver os fatos citados (guia, regra,
   cláusula de contrato), o recurso gerado (carta + XML) com cada
   afirmação ligada a uma fonte. Faturista aprova e "envia".
5. (2:20–2:50) Resultado: operadora simulada responde (pago/negado),
   sistema registra pagamento e mostra a taxa de êxito cobrada só sobre o
   valor efetivamente pago.
6. (2:50–3:00) Fechamento: métrica de precisão/recall das regras de
   validação contra os erros injetados nos dados sintéticos (ver
   docs/data/synthetic.md), para mostrar que o sistema é medido, não só
   demonstrado.

## Requisitos

### Validação pré-envio
- Validar lote XML TISS 4.03.00 contra o XSD oficial da ANS.
- Validar contra regras de contrato (ex: prazo de envio, campos
  obrigatórios por operadora).
- Reportar cada violação com localização no XML (guia, campo) e a regra
  violada.

### Conciliação
- Casar cada item faturado do lote com o item correspondente no
  demonstrativo de análise de conta da operadora.
- Classificar cada item como: pago integral, pago parcial (com glosa),
  glosado integral, não encontrado no demonstrativo.
- Registrar o motivo de glosa (código ANS) de cada item glosado.

### Fila de recurso
- Ordenar itens glosados por `valor glosado × chance de êxito × urgência
  (dias até o prazo de recurso)`.
- Chance de êxito é um score composto: motivo de glosa + histórico
  sintético clínica-operadora + reincidência do mesmo motivo. Documentado e
  testável (não é caixa-preta).
- Urgência cai a zero (ou prioridade máxima) perto do prazo contratual de
  recurso; depois do prazo, o item sai da fila ativa e é marcado como
  expirado.

### Geração de recurso
- Montar os fatos citáveis do item (dados da guia, regra de validação
  violada, cláusula de contrato relevante) antes de chamar o LlmPort.
- LlmPort só redige carta + XML de Recurso de Glosa a partir desses fatos.
  Saída validada por Zod.
- Cada afirmação do texto gerado deve referenciar pelo menos um fato, regra
  ou cláusula do conjunto montado pelo domínio — nunca um fato inventado
  pelo LLM.
- Faturista revisa e aprova antes do "envio" (que é sempre simulado neste
  MVP).

### Registro de pagamento e taxa de êxito
- Ao "enviar" o recurso, `OperadoraPort` decide pago/negado e valor pago,
  de forma síncrona e determinística a partir de regras sintéticas.
- Taxa de êxito é configurável por contrato (clínica × operadora) e
  incide só sobre o valor efetivamente pago.
- Esse registro fica visível na fila/histórico da clínica.

## Critérios de aceite (verificáveis)

1. Um lote XML com erro de schema injetado é rejeitado pela validação XSD,
   com a localização do erro reportada. Comando: `bun test` no pacote que
   cobre o spike/validador.
2. Um lote XML válido no schema, mas violando uma regra de contrato
   sintética (ex: prazo), é aceito no XSD e rejeitado pela regra de
   contrato, com a regra violada identificada.
3. Dado um lote faturado e um demonstrativo com pelo menos 1 glosa por
   operadora (2-3 operadoras), a conciliação classifica 100% dos itens em
   uma das 4 categorias (pago integral, pago parcial, glosado integral,
   não encontrado).
4. A fila de recurso está ordenada de forma estável e reprodutível pelo
   score composto — mesmo input produz mesma ordem (teste de domínio, sem
   mocks de tempo/rede).
5. Toda afirmação no texto do recurso gerado tem um fato/regra/cláusula
   correspondente no conjunto montado pelo domínio (teste que percorre o
   output do LlmPort fake e verifica referências).
6. Um recurso não pode ser "enviado" sem aprovação explícita da faturista
   (teste de application/http).
7. Após a resposta simulada da operadora, o valor da taxa de êxito
   registrado é igual a `valorPago × taxaDoContrato`, usando a taxa do
   contrato clínica-operadora correspondente, não uma constante global.
8. O gerador de dados sintéticos produz um relatório de precisão/recall
   das regras de validação e conciliação contra os erros injetados e
   rotulados (ver docs/data/synthetic.md).

## Fora do escopo

- Glosa técnica e qualquer julgamento clínico.
- Integração real com portais de operadora.
- Envio real de recurso a qualquer operadora real.
- Login multiusuário / autenticação.
- Qualquer dado pessoal real — tudo é sintético e marcado como tal.

## Hipóteses que dependem de entrevista com clientes

- Se a chance de êxito composta (motivo + histórico clínica-operadora +
  reincidência) é o modelo certo, ou se faturistas confiam mais num motivo
  simples e explicável.
- Qual o prazo real médio de recurso por operadora e se varia tanto quanto
  o MVP assume.
- Se a taxa de êxito configurável por contrato reflete como clínicas reais
  negociam esse serviço, ou se o modelo de cobrança é outro (ex: fixo por
  recurso, por faixa de valor).
- Se a faturista quer aprovar recurso por item ou em lote.
- Quais campos de contrato são realmente usados nas regras de validação
  pré-envio hoje (o MVP assume um subconjunto sintético pequeno).
