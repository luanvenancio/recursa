# T06 — perguntas (BLOCKED no triage)

O spec diz "montar os fatos citáveis do item (dados da guia, regra de validação violada, cláusula
de contrato relevante)", e que cada afirmação cite uma fonte `{tipo: fato|regra|clausula, id}`.
Não define: o que é uma cláusula "relevante" para uma glosa, nem o formato dos ids. Hoje
`Clausula` é só `{id, texto}`, sem ligação com código de glosa.

1. Relevância da cláusula: sugestão = `Clausula` ganha `codigosGlosa?: string[]`; a cláusula é
   relevante se a lista contém o código da glosa ou se a lista é ausente (cláusula geral, ex.:
   prazo de recurso). Confirma, ou prefere outro critério (ex.: todas as cláusulas do contrato)?
2. Ids das fontes: sugestão = `fato:guia:<numero>`, `fato:item:<itemId>`, `fato:glosa:<itemId>`
   (código ANS + valor), `regra:<regra>:<guia>[:<campo>]` (violações da T05 daquela guia, mais a
   de prazo do lote), `clausula:<id>`. O `id` no schema do LlmPort é string livre, então esses
   ids ficam só no domínio. Ok? (Obs.: o teste da T02 usa `guia:123`; é só exemplo e não conflita.)
3. Entrada da função: sugestão = `montarFatos({ lote, guia, item, glosa, contrato, violacoes })`
   com `violacoes` já calculadas pela T05; saída = lista estruturada de `{tipo, id, descricao,
   dados}` mais um `Set`/função `existe(tipo,id)` para o teste do critério 5 verificar referências.
   Ok?
4. Tipo `FatoCitavel`: moram em `domain/fatos-recurso` (não em contracts), já que o schema do
   LlmPort só precisa de `{tipo,id}`. Ok?
