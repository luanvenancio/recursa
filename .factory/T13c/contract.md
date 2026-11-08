# Contrato T13c

**Task**: T13c: Application — gerarRecurso (fatos, LlmPort, Zod, rascunho)

**Spec references**
- docs Task 13c: "monta os fatos (T06), chama o `LlmPort`, valida a saída com `recursoLlmSaidaSchema` e grava o recurso como rascunho. Pronto quando: toda fonte citada existe no conjunto de fatos (critério 5); saída inválida do LLM vira erro de domínio, nunca entra no repositório."
- spec "Geração de recurso": montar os fatos citáveis antes de chamar o LlmPort; LlmPort só redige; "saída validada por Zod"; "Cada afirmação ... deve referenciar pelo menos um fato, regra ou cláusula do conjunto montado pelo domínio — nunca um fato inventado pelo LLM"; "Faturista revisa e aprova antes do envio".
- AGENTS.md: "Toda saída do LlmPort passa por Zod antes de entrar no domínio."

**Intent**: `gerarRecurso(deps, {itemId})` orquestra: carrega glosa/lote/contrato, recalcula violações, monta fatos, chama o LLM, valida (Zod + fontes), grava rascunho.

**Scope**: domain/fatos-recurso/fontes.ts (+teste), application/{gerar-recurso.ts,recurso.test.ts,erros.ts,index.ts}. ~6 arquivos, ~170 linhas.

**Decisões (minhas)**
- Violações do lote são recalculadas com `validarContrato` (a T13a não persiste lotes rejeitados nem violações).
- Id do recurso determinístico: `rec-<itemId>`; um item só tem um recurso (`recurso_ja_existe`).
- A checagem "toda fonte citada existe no conjunto" é regra de domínio (`fontesInexistentes`), aplicada em runtime sobre a saída do LLM.
- Erros novos em `ErroApp`: `glosa_nao_encontrada`, `saida_llm_invalida`, `fonte_inexistente`, `recurso_ja_existe` (além de `lote_nao_encontrado`, `contrato_nao_encontrado`, `falha_port`, `dominio`).

**Assertions**
- A1 (domínio): `fontesInexistentes` devolve as fontes ausentes do conjunto (e vazio quando todas existem)
- A2: com LlmPort fake, grava recurso `rascunho` (`rec-<itemId>`) cujas fontes existem; para lote com violação de prazo, as fontes incluem a regra e as cláusulas do contrato
- A3: LLM com fonte inventada => `fonte_inexistente`, nada gravado
- A4: saída malformada => `saida_llm_invalida`, nada gravado; exceção do LLM => `falha_port`
- A5: item sem glosa => `glosa_nao_encontrada`; segundo pedido => `recurso_ja_existe`
- A6: `bun run check` verde
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: aprovação/envio (T13d), LLM real, XML TISS de recurso.
