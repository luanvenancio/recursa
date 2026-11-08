# Contrato T02

**Task**: T02: Contracts — tipos e schemas Zod compartilhados em packages/core/src/contracts

**Spec references**
- Task 02: "definir em packages/core/src/contracts os tipos de domínio (Guia, ItemFaturado, Glosa, Recurso, Contrato, Lote) e os schemas Zod da saída do LlmPort. Pronto quando: tipos exportados, sem lógica, sem I/O. Prova: bun run check."
- spec: "LlmPort só redige carta + XML de Recurso de Glosa a partir desses fatos. Saída validada por Zod."
- spec: "Cada afirmação do texto gerado deve referenciar pelo menos um fato, regra ou cláusula ... nunca um fato inventado pelo LLM."
- spec: taxa de êxito "configurável por contrato (clínica × operadora)"; "Registrar o motivo de glosa (código ANS)"; prazo de recurso contratual.

**Intent**: tipos e schemas compartilhados, sem lógica, para as tasks seguintes.

**Scope**: packages/core/src/contracts/{tipos.ts,llm.ts,index.ts}, re-export em packages/core/src/index.ts, teste novo contracts/llm.test.ts. Máx 5 arquivos, ~120 linhas.

**Assertions**
- A1: schema da saída do LlmPort aceita {carta, xml, afirmacoes[{texto, fontes[{tipo,id}]}]} válido (bun test packages/core/src/contracts)
- A2: rejeita afirmação sem fontes, carta vazia, tipo de fonte desconhecido
- A3: tipos Guia, ItemFaturado, Glosa, Recurso, Contrato, Lote exportados de packages/core/src/contracts (typecheck no teste)
- A4: `bun run check` verde (fronteiras de camada)
Teste novo falha hoje (módulo inexistente).

**Decisões (derivadas, não explícitas no spec)**: valores em centavos inteiros; datas como string ISO (domínio puro, sem Date); schemas Zod do LlmPort ficam em contracts (texto da task), não em ports.

**Non-goals**: lógica de domínio, ports, adapters, schemas Zod de HTTP.
