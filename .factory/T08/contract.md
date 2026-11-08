# Contrato T08

**Task**: T08: Adapter fake — LlmPort determinístico (template, sem rede)

**Spec references**
- docs Task 08: "adapter que monta a carta/XML por template a partir dos fatos (Task 06), sem chamada de rede, garantindo que toda afirmação cita um fato recebido. Pronto quando: saída sempre passa no schema Zod da Task 07; teste verifica que cada frase referencia um fato existente. Prova: bun test packages/core/src/adapters/fake/llm"
- spec: "LlmPort só redige carta + XML de Recurso de Glosa a partir desses fatos." "Cada afirmação ... referenciar pelo menos um fato, regra ou cláusula ... nunca um fato inventado."
- Critério 5: teste percorre o output do LlmPort fake e verifica referências.
- ARCHITECTURE: fake = template + interpolação, sem chamada de rede; adapters importam ports e domain, nunca application.

**Intent**: `criarLlmFake(): LlmPort` determinístico.

**Scope**: adapters/fake/llm/{llm-fake.ts,llm-fake.test.ts}. Máx 2 arquivos, ~100 linhas.

**Decisões (minhas; o spec não fixa o template)**
- Uma afirmação por fato recebido, citando exatamente aquele fato (`{tipo,id}`); prefixos por tipo ("Regra violada:", "Cláusula contratual:"); toda frase da carta é o texto de uma afirmação.
- XML é um recurso de glosa SIMPLIFICADO (`<recursoGlosa>` com glosa e `<fundamento fonte="id">`), com escape; não é o XML TISS oficial e não é validado contra o XSD nesta task.
- Sem fatos => `afirmacoes: []` (schema do LlmPort rejeita, a application trata); o fake não inventa fonte.

**Assertions**
- A1: saída (com fatos reais de montarFatos) passa em recursoLlmSaidaSchema
- A2: toda fonte de toda afirmação existe no conjunto de fatos (`existe`); toda afirmação cita ≥1 fonte; todo texto de afirmação aparece na carta
- A3: mesma entrada => mesma saída; nenhuma rede/relógio/aleatoriedade
- A4: sem fatos => schema rejeita; texto com `<`/`&` é escapado no XML
- A5: `bun run check` verde
Teste novo falha hoje (módulo inexistente).

**Non-goals**: XML TISS válido, provider real, application.
