# Contrato T06

**Task**: T06: Domain — montagem de fatos citáveis para o recurso

**Spec references**
- "Montar os fatos citáveis do item (dados da guia, regra de validação violada, cláusula de contrato relevante) antes de chamar o LlmPort."
- "Cada afirmação do texto gerado deve referenciar pelo menos um fato, regra ou cláusula do conjunto montado pelo domínio — nunca um fato inventado pelo LLM."
- Critério 5: teste percorre referências e verifica que existem no conjunto montado pelo domínio.
- Task 06: lista estruturada, testável, sem depender do LlmPort, sem gerar texto. Prova: `bun test packages/core/src/domain/fatos-recurso`.

**Intent**: `montarFatos(entrada)` pura devolve fatos citáveis e `existe(tipo,id)`.

**Scope**: contracts/tipos.ts (+`codigosGlosa?` em Clausula), domain/fatos-recurso/{montar-fatos.ts,montar-fatos.test.ts}. Máx 3 arquivos de código, ~140 linhas.

**Decisões (aprovadas pelo usuário em questions.md)**
- Cláusula relevante: `codigosGlosa` ausente (geral) ou contendo o código da glosa; lista vazia = nunca relevante.
- Ids: `fato:guia:<numero>`, `fato:item:<itemId>`, `fato:glosa:<itemId>`, `regra:campo_obrigatorio:<guia>:<campo>`, `regra:prazo_envio:<loteId>`, `clausula:<id>`. Tipo (fato|regra|clausula) segue no campo `tipo`.
- Entrada `{lote,guia,item,glosa,contrato,violacoes}`; só violações da guia do item + a de prazo (sem guiaNumero) entram.
- Ordem: guia, item, glosa, regras (ordem da entrada), cláusulas (ordem do contrato).
- Tipos de fato ficam em domain/fatos-recurso. `erro` para entradas inconsistentes (item≠glosa, item fora da guia, guia fora do lote, contrato de outra clínica/operadora).

**Assertions**
- A1 fatos base (guia/item/glosa) com dados corretos
- A2 regras: só da guia + prazo do lote
- A3 cláusulas: geral e específica entram, não-correspondente e lista vazia não
- A4 `existe` true para fonte montada, false para inventada ou tipo trocado
- A5 entradas inconsistentes => `_tag:"erro"`
- A6 mesma entrada => mesma saída (determinismo)
- A7 `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: gerar texto, chamar LlmPort, calcular violações, persistência.
