# Contrato T13b

**Task**: T13b: Application — montarFilaRecurso (Recurso ganha resultado/valorPago)

**Spec references**
- docs Task 13b: "`Recurso` ganha `resultado?` e `valorPago?`, e `StatusRecurso` ganha `"respondido"` (campos opcionais). `montarFilaRecurso` lê glosas, contrato, histórico e reincidência (derivados dos recursos respondidos no repositório ...), usa o score da T04 e devolve fila ativa + expirados. Pronto quando: fila com 2+ operadoras ordenada e reproduzível usando só adapters fake; sem escrita nova nos ports."
- spec "Fila de recurso": ordenar por valor × chance × urgência; chance composta (motivo + histórico sintético clínica-operadora + reincidência); depois do prazo o item sai da fila ativa e é marcado como expirado. Critério 4 (ordem estável, reprodutível).
- ARCHITECTURE passo 3: "dados do contrato e do histórico sintético, via RepositoryPorts"; Clock para prazos.

**Intent**: `montarFilaRecurso(deps)` orquestra leitura + score do domínio.

**Scope**: contracts/tipos.ts (+campos opcionais em Recurso), domain/validacao-contrato/validar.ts (só `export` de `diaAbsoluto`), domain/fila/{prazo.ts,prazo.test.ts}, application/{montar-fila.ts,fila.test.ts,index.ts}. ~7 arquivos, ~200 linhas.

**Decisões (minhas, onde o spec não fixa)**
- Dias restantes = `prazoRecursoDias` − (hoje − `lote.dataEnvio`), calculados no domínio (`diasRestantes`). O modelo não tem data do demonstrativo; a data-base é a do envio do lote (revisável).
- Glosas que já têm recurso (qualquer status) saem da fila.
- Histórico = semente de `historico.obter` + recursos `respondido` derivados (êxito = `resultado: "pago"`); reincidência = semente de `historico.reincidencias` + outros recursos respondidos do mesmo código na mesma clínica-operadora. A leitura é por `lotes.listar` + `glosas.listarPorLote` + `recursos.listar`; nenhum método novo nos ports.
- Saída: `{ativa, expirados}` com `operadoraId`, `guiaNumero`, `codigoGlosa`, `loteId` além do score.
- Contrato inexistente => erro `contrato_nao_encontrado`; falha de port => `falha_port`.

**Assertions**
- A1 (domínio): `diasRestantes` = prazo − dias decorridos; 0 no último dia; negativo depois; data inválida => erro
- A2: fila com ≥2 operadoras, todas as glosas do gabarito, ordenada por score desc e idêntica em duas chamadas
- A3: avançar o relógio além do prazo move itens para `expirados`
- A4: recurso respondido pago muda histórico: glosa de outro código sobe ×(2/3)/(1/2); do mesmo código ×(2/3)/(1/2)×0,8; a glosa já recorrida sai da fila
- A5: semente de histórico/reincidência altera a chance
- A6: contrato ausente => erro; `bun run check` verde
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: gerar/aprovar/enviar recurso (T13c-d), escrita de histórico, HTTP.
