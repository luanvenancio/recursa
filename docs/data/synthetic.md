# Dados sintéticos — Recursa

## Objetivo

Gerar lotes XML TISS 4.03.00, demonstrativos de análise de conta e
contratos clínica-operadora totalmente sintéticos, com erros conhecidos e
rotulados, para medir precisão e recall das regras de validação e
conciliação — não só demonstrar o sistema funcionando no caminho feliz.

## Regras inegociáveis dos dados

- Nenhum dado pessoal real. Todo nome de paciente tem o sufixo
  `(SINTÉTICO)`. Carteirinhas usam prefixo `SINT-` e nunca colidem com
  formato real de operadora existente.
- Nenhum CPF gerado tem dígito verificador válido (gerar número aleatório e
  descartar qualquer um que passe a validação de dígito verificador).
- Operadoras são fictícias: nomes e registros ANS fora da faixa real
  (ex: prefixo `9999` + sequencial), nunca o nome ou código de uma
  operadora existente.
- Clínica é fictícia: 1 clínica sintética para o MVP (nome livre, marcado
  SINTÉTICO).

## Escopo da demo

- 1 clínica sintética.
- 2-3 operadoras sintéticas, cada uma com contrato próprio (prazo de
  recurso, taxa de êxito, regras de contrato específicas).
- Múltiplos lotes XML por operadora, cobrindo o período da demo.
- ~20-40 guias por lote, suficiente para popular a fila de recurso com
  variedade de motivo de glosa sem inflar o tempo de geração/validação.

## Regras reais nos contratos sintéticos

As operadoras são sintéticas, mas o prazo de recurso, o canal e os limites de
cada contrato espelham manuais públicos de operadoras (lidos em 2026-11-15).
São regras operacionais publicadas pelas próprias operadoras, sem dado
pessoal. Código: `packages/core/src/synthetic/regras-publicas.ts`.

| Operadora da demo | Perfil | Prazo de recurso | Canal | Manual |
|---|---|---|---|---|
| Alfa | `xml-tiss` | o do contrato (sorteado: 30, 45 ou 60) | só XML TISS de Recurso de Glosa | [Plan-Assiste MPU, Manual Recurso de Glosa](https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Manual_Recurso_Glosa.pdf) e [guia de erros de importação](https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Erros_importao_XMLS_Recurso.docx.pdf) |
| Beta | `portal-60` | 60 dias do extrato de pagamento | portal TISS | [Saúde Petrobras, perguntas e respostas de faturamento](https://saudepetrobras.com.br/data/files/BB/52/34/FF/ABE1481070EDCE38004CF9C2/FAQ%20guia%20de%20honorarios.pdf) |
| Gama | `portal-30` | 30 dias do pagamento | portal da operadora, digitado | [Fundação Copel, Manual ao Prestador: Recurso de Glosa](https://prestador.fcopel.org.br/wp-content/uploads/2024/11/Manual-do-prestador-Recurso-de-Glosa-Versao-.pdf) |

O que entra no contrato:

- `prazoRecursoDias` vem do manual quando ele fixa o número. O manual do
  Plan-Assiste remete ao termo de credenciamento, então nesse perfil o número
  continua sorteado.
- A cláusula `<operadora>-prazo` traz `fonte` (documento, emissor, link,
  página e trecho curto). O fato citável da cláusula leva esses campos em
  `dados` (`fonteUrl`, `fontePagina`, ...), então chegam à API em `fatos`.
- `regrasRecurso` lista as demais regras, cada uma com fonte: limite de 500
  caracteres sem quebra de linha, no máximo dois recursos por item, valor
  recursado até o valor glosado, novo recurso só depois da análise do
  anterior, todos os itens do protocolo de uma vez, prazo de resposta.

Limites conhecidos:

- Os manuais contam o prazo a partir do pagamento ou do extrato. O domínio
  ainda conta a partir da data de envio do lote, porque o demonstrativo não
  tem data. O número de dias é real; o marco é aproximado.
- As checagens do recurso (`domain/checagens`) leem `regrasRecurso`: limite da
  justificativa, valor máximo e limite de recursos por item. As demais regras
  (canal, versão TISS, itens do protocolo juntos, documentação) ficam só
  registradas. Contrato sem número de limite usa 500, o único publicado.
- O manual do PAS/Serpro (60 dias) não pôde ser lido: o servidor recusou a
  conexão. Não entrou.

## Gerador

Pacote `packages/core` (ou pacote próprio `packages/synthetic-data`, a
decidir na Task de implementação) expõe funções puras que recebem uma seed
numérica e devolvem:

1. **Contratos** — 2-3 contratos clínica-operadora, cada um com prazo de
   recurso (dias), taxa de êxito, e um pequeno conjunto de regras de
   contrato (ex: campo obrigatório X para operadora Y, prazo de envio Z
   dias).
2. **Lotes XML TISS 4.03.00** — guias faturadas, válidas contra o XSD por
   padrão, com valores e procedimentos sintéticos plausíveis.
3. **Erros injetados no XML** — um subconjunto dos lotes recebe mutações
   rotuladas:
   - erro de schema (campo obrigatório removido, tipo trocado) → deve
     falhar na validação XSD;
   - violação de regra de contrato (prazo de envio vencido, campo
     obrigatório da operadora ausente) → passa no XSD, falha na regra de
     contrato;
   - nenhum erro → deve passar em ambas.
4. **Demonstrativo de análise de conta** — para cada guia faturada, decide
   sinteticamente: pago integral, pago parcial com glosa (motivo ANS),
   glosado integral (motivo ANS), ou omitido (simula "não encontrado").
   A distribuição de motivos de glosa é parametrizável por operadora, para
   dar variedade de score na fila.
5. **Rótulo esperado** — para cada guia e cada lote, o gerador também
   produz o resultado esperado (classificação de conciliação, violação de
   validação esperada ou não) lado a lado com o dado gerado, para servir de
   gabarito nos testes de precisão/recall.

## Determinismo

Mesma seed → mesmo lote, mesmo demonstrativo, mesmos erros injetados, mesmo
gabarito. Isso é o que permite os critérios de aceite do mvp.spec.md serem
testados sem flakiness.

## Medição de precisão e recall

Um script/teste roda o gerador com N seeds, roda os validadores e o
conciliador do domínio contra a saída, e compara com o gabarito:

- **Precisão da validação XSD**: dos lotes marcados pelo sistema como
  inválidos, quantos realmente tinham erro injetado de schema.
- **Recall da validação XSD**: dos lotes com erro injetado de schema,
  quantos o sistema pegou.
- Mesmas duas métricas para violação de regra de contrato.
- **Precisão/recall da conciliação**: por categoria (pago integral, pago
  parcial, glosado integral, não encontrado), comparar classificação do
  sistema com o gabarito.

Meta para o MVP: 100% de precisão e recall nas validações (são regras
determinísticas, erro aqui é bug, não limitação de modelo) e relatório
publicado nos resultados do repositório — não é meta de machine learning,
é teste de regressão do domínio.

## Onde fica o código

- Gerador: função pura em `packages/core` (ou `packages/synthetic-data`),
  sem I/O — devolve estruturas em memória; um script separado em
  `scripts/` serializa para arquivos XML/JSON quando necessário para seed
  do `RepositoryPorts` fake ou para fixtures de teste.
- Script de medição de precisão/recall roda via `bun test` ou
  `bun run <script>`, listado em docs/tasks/mvp.tasks.md.
