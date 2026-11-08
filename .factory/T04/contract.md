# Contrato T04

**Task**: T04: Domain — score da fila de recurso (valor × chance × urgência)

**Spec references**
- "Ordenar itens glosados por `valor glosado × chance de êxito × urgência (dias até o prazo de recurso)`."
- "Chance de êxito é um score composto: motivo de glosa + histórico sintético clínica-operadora + reincidência do mesmo motivo. Documentado e testável."
- "Urgência cai a zero (ou prioridade máxima) perto do prazo contratual de recurso; depois do prazo, o item sai da fila ativa e é marcado como expirado."
- Critério 4: "ordenada de forma estável e reprodutível ... mesmo input produz mesma ordem (teste de domínio, sem mocks de tempo/rede)."
- Task 04: testes cobrem urgência no prazo e após o prazo (item expira). Prova: `bun test packages/core/src/domain/fila`.

**Intent**: função pura `montarFila(entradas)` que pontua, ordena e separa itens ativos/expirados.

**Scope**: domain/fila/{score.ts,score.test.ts}. Máx 2 arquivos de código, ~140 linhas.

**Decisões (aprovadas pelo usuário em questions.md)**
- urgência = 0,1 + 0,9 × (1 − diasRestantes/prazoRecursoDias), limitada a [0,1]; diasRestantes < 0 => expirado (fora da fila ativa).
- chance = base[código] × histórico × penalidade. Base: tabela SINTÉTICA {1801:0,8; 1705:0,6; 1001:0,3}, padrão 0,5 para código fora da tabela. histórico = (exitos+1)/(recursos+2) (suavização de Laplace). penalidade = max(0,3; 0,8^reincidencias).
- Entrada traz historico {recursos, exitos} e reincidencias já contados; diasRestantes recebido pronto (domínio não lê relógio).
- Desempate: itemId ascendente. Entrada inválida (valor<0, prazo<=0, exitos>recursos, reincidências<0) => Result erro.

**Assertions**
- A1: score numérico bate com a fórmula (valor 10000, 1801, 3/8 êxitos, 1 reincidência, 30/60 dias => 1408)
- A2: ordem decrescente por score; mesmo conjunto embaralhado => mesma ordem; empate desempata por itemId
- A3: diasRestantes<0 vai para expirados e não entra na fila ativa; diasRestantes=0 continua ativo com urgência 1
- A4: cada fator da chance (motivo, histórico, reincidência) altera o score na direção esperada; código desconhecido usa 0,5
- A5: entrada inválida => `_tag:"erro"`; A6: `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: cálculo de dias a partir de datas, contagem de histórico/reincidência, persistência, UI.
