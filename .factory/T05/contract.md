# Contrato T05

**Task**: T05: Domain — validação de regras de contrato sintéticas

**Spec references**
- "Validar contra regras de contrato (ex: prazo de envio, campos obrigatórios por operadora)."
- "Reportar cada violação com localização no XML (guia, campo) e a regra violada."
- Critério 2: lote válido no schema mas violando regra de contrato (ex.: prazo) é "rejeitado pela regra de contrato, com a regra violada identificada."
- Task 05: função pura sobre lote parseado; retorna lista de violações com guia/campo/regra. Prova: `bun test packages/core/src/domain/validacao-contrato`.

**Intent**: `validarContrato(lote, contrato)` pura, devolve as violações.

**Scope**: contracts/tipos.ts (+`campos?` opcional em Guia), domain/validacao-contrato/{validar.ts,validar.test.ts}. Máx 3 arquivos de código, ~130 linhas.

**Decisões (aprovadas pelo usuário em questions.md)**
- Prazo: violação se `dataEnvio` > último dia da `competencia` + `prazoEnvioDias` (datas ISO, aritmética pura via Date.UTC, sem relógio).
- Campos: `Guia.campos?: Record<string,string>` (opcional para não quebrar testes existentes); `Contrato.camposObrigatorios` lista nomes; violação se ausente ou vazio (trim).
- Violação: `{regra:"prazo_envio"|"campo_obrigatorio", guiaNumero?, campo?, detalhe}`. Resultado `ok` com lista (vazia = conforme); `erro` só para entrada malformada (data ISO inválida, contrato de outra clínica/operadora).
- Ordem: prazo primeiro, depois guias na ordem do lote, campos na ordem do contrato.

**Assertions**
- A1: dataEnvio no limite não viola; 1 dia depois viola `prazo_envio` (inclui competência de fevereiro bissexto)
- A2: campo ausente e campo vazio geram `campo_obrigatorio` com guiaNumero e campo; campo preenchido não gera
- A3: várias violações juntas, ordem determinística; lote conforme => lista vazia
- A4: clínica/operadora divergente ou data inválida (ex.: 2026-02-30) => `_tag:"erro"`
- A5: `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: parsing XML, validação XSD, localização por linha do XML, outras regras de contrato.
