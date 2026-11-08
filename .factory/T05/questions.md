# T05 — perguntas (BLOCKED no triage)

O spec pede "prazo de envio" e "campos obrigatórios por operadora" e que cada violação traga
guia/campo/regra, mas não define de onde vem a data-base do prazo nem como um campo da guia é
representado no lote parseado (hoje `Guia` só tem `numero` e `itens`; `Contrato.camposObrigatorios`
é `string[]`). Sem isso eu teria que inventar o modelo.

1. Prazo de envio: sugestão = violação quando `dataEnvio` do lote > último dia da `competencia`
   + `prazoEnvioDias` do contrato (datas ISO, cálculo puro sem Date do relógio). Confirma essa
   data-base, ou o prazo conta de outro marco (ex.: data de atendimento por guia)?
2. Campos obrigatórios: sugestão = adicionar `campos: Record<string, string>` em `Guia` (valores
   já extraídos do XML) e `Contrato.camposObrigatorios` passa a ser lista de nomes desses campos;
   violação quando o campo estiver ausente ou vazio na guia. Ok? Há campos reais que você quer
   como exemplo (ex.: `numeroCarteira`, `registroANS`)?
3. Formato da violação: sugestão `{ regra: "prazo_envio" | "campo_obrigatorio", guiaNumero?: string,
   campo?: string, detalhe: string }` (prazo é do lote, sem guia). Ok?
4. A lista de violações é sempre `ok` (vazia = lote conforme) e `erro` só para entrada malformada
   (data ISO inválida, contrato de outra clínica/operadora que o lote). Ok?
