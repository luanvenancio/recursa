# Contrato T12

**Task**: T12: Script de precisão/recall contra o gabarito

**Spec references**
- docs/data/synthetic.md "Medição de precisão e recall": roda o gerador com N seeds, roda os validadores e o conciliador contra a saída e compara com o gabarito: precisão/recall da validação XSD; mesmas duas métricas para violação de regra de contrato; precisão/recall da conciliação por categoria (pago integral, pago parcial, glosado integral, não encontrado). "Meta para o MVP: 100% de precisão e recall nas validações ... relatório publicado nos resultados do repositório."
- spec critério 8: "O gerador de dados sintéticos produz um relatório de precisão/recall das regras de validação e conciliação contra os erros injetados e rotulados."
- Task T12: "imprime precisão/recall por categoria; 100% nas validações determinísticas. Prova: bun run scripts/medir-precisao.ts"

**Intent**: `medir(seeds, xsd?)` + `formatar` + CLI.

**Scope**: scripts/medir-precisao.ts, scripts/medir-precisao.test.ts. Máx 2 arquivos, ~150 linhas.

**Decisões (minhas)**
- Positivo XSD = lote que o sistema acusa como inválido; verdade = rótulo `erro_schema`. Positivo contrato = lote com ≥1 violação; verdade = `violacao_contrato`; extra: precisão/recall no nível de violação (regra, guia, campo). Conciliação: um-contra-todos por categoria, sobre todos os itens, usando `conciliar` contra o gabarito (lotes originais).
- Denominador zero => métrica `null` impressa como "n/a" (não conta como falha).
- CLI: `bun run scripts/medir-precisao.ts [N=5] [--out arquivo.md]`; imprime tabela markdown; escreve o arquivo só com `--out`. Sai com código 1 se alguma validação (XSD/contrato) não for 100%; conciliação também deve ser 100%.
- `xsd` injetável (padrão: `validateTissXml` do spike) para testar a matemática sem o xmllint.

**Assertions**
- A1: com validador XSD fiel ao rótulo, XSD, contrato e conciliação dão precisão=recall=1 (seeds 0..2)
- A2: validador que nunca acusa => recall XSD 0 e precisão n/a; validador que sempre acusa => recall 1 e precisão < 1 (a medição detecta erro)
- A3: `formatar` lista as métricas de XSD, contrato (lote e violação) e 4 categorias de conciliação
- A4: `bun run scripts/medir-precisao.ts 1` imprime o relatório e sai com 0
- A5: `bun run check` verde
Teste novo falha hoje (módulo inexistente).

**Non-goals**: persistir resultados em CI, outras métricas, seeds >N padrão.
