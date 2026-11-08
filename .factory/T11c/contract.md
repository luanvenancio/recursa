# Contrato T11c

**Task**: T11c: Gerador sintético — erros injetados (schema e contrato) + gabarito de validação

**Spec references**
- docs/data/synthetic.md: "Erros injetados no XML — um subconjunto dos lotes recebe mutações rotuladas: erro de schema (campo obrigatório removido, tipo trocado) → deve falhar na validação XSD; violação de regra de contrato (prazo de envio vencido, campo obrigatório da operadora ausente) → passa no XSD, falha na regra de contrato; nenhum erro → deve passar em ambas." "Rótulo esperado — para cada guia e cada lote ... resultado esperado ... como gabarito." Determinismo: "mesma seed → mesmos erros injetados, mesmo gabarito."
- spec critérios 1 e 2 (erro de schema rejeitado com localização; violação de contrato passa no XSD e falha na regra com a regra identificada).
- Task T11c (docs/tasks/mvp.tasks.md).

**Intent**: `injetarErros(dados, seed)` devolve, por lote, XML + lote (possivelmente mutado) + rótulo esperado.

**Scope**: synthetic/erros.ts, synthetic/erros.test.ts (rápido, sem XSD), scripts/erros-xsd.test.ts (XSD), pequenas mudanças em synthetic/gerador.ts e synthetic/xml-tiss.ts. Máx 6 arquivos, ~200 linhas.

**Decisões (minhas)**
- Campo obrigatório "violável sem quebrar o XSD": `indicacaoClinica` (opcional no XSD) passa a existir em todas as guias e em `camposObrigatorios` dos contratos; o XML o emite só se presente. `numeroCarteira`/`registroANS` seguem obrigatórios no contrato mas são exigidos pelo XSD, então não são mutados.
- Classes: valido, erro_schema, violacao_contrato. Lotes 0..3 forçados (valido, schema, prazo, campo); demais por pesos 50/25/25 via RNG derivado da seed.
- Mutações de schema (em string do XML): remover `numeroGuiaPrestador`, trocar `valorUnitario` por "abc", `Padrao` = 9.99.99. Rótulo traz o `elemento` esperado na mensagem do XSD.
- Violação de contrato muda o objeto Lote antes de serializar: prazo (dataEnvio além do limite) ou 1-3 guias sem `indicacaoClinica`. Rótulo lista violações `{regra, guiaNumero?, campo?}`.

**Assertions**
- A1: mesma seed => mesmos rótulos/XML; as 3 classes presentes
- A2: para todo lote, `validarContrato` retorna exatamente as violações do rótulo (lotes valido/erro_schema => []), em 30 seeds (precisão/recall 100%)
- A3 (XSD): lote valido/violacao_contrato => XSD ok; erro_schema => XSD falha com mensagem contendo o `elemento` e linha informada
- A4: o XML mutado difere do limpo; lote do rótulo de contrato permanece válido no XSD
- A5: `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: relatório de precisão/recall (T12), métricas de conciliação, outros tipos de erro.
