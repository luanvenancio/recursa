# T17 — perguntas (BLOCKED no triage)

A T17 ("endpoints Hono: upload, fila, recurso, pagamento") não cabe no limite da factory (~6
arquivos / ~200 linhas) e esconde uma peça que nenhuma task cobre: **ler o XML TISS enviado e o
demonstativo**. `validarLote` e `conciliarLote` (T13a) recebem objetos (`Lote`,
`ItemDemonstrativo[]`), não XML. Também faltam decisões de borda.

1. Parser de XML → `Lote` (nova peça). Sugestão: uma task nova, com `fast-xml-parser` (já decidido
   no AGENTS.md), que extrai do `mensagemTISS`: id/competência/data do lote, guias, itens
   (procedimento, valor) e os campos usados pelas regras (`numeroCarteira`, `registroANS`,
   `indicacaoClinica`). Formato do **demonstativo**: sugiro JSON (array de `ItemDemonstrativo`) no
   MVP, porque o XSD de demonstrativo é outro conjunto de mensagens e o gerador já produz esse
   formato. Ok, ou quer o demonstrativo também em XML TISS?
2. Divisão sugerida (você ajusta tasks.md e docs/tasks/mvp.tasks.md, como na T11/T13):
   - T17a: `criarApp(deps)` em `apps/api` (Hono + Zod na borda), wiring com adapters fake semeados
     pelo gerador (`gerarDados`): `GET /fila`, `POST /recursos` (gerar), `POST /recursos/:id/aprovar`,
     `POST /recursos/:id/enviar`, `GET /pagamentos`, `GET /recursos`. Sem upload ainda.
   - T17b: parser XML→Lote (fast-xml-parser) em `packages/core` (puro) + teste contra os lotes do
     gerador (XML serializado → Lote ≡ original).
   - T17c: `POST /lotes` (XML + demonstativo JSON): adapter real do `ValidadorXmlPort` com
     `xmllint-wasm` em `apps/api`, `validarLote` + `conciliarLote`.
3. Seed da demo: sugestão = a API sobe com repositórios fake já populados (contratos + 3 operadoras
   + lotes conciliados, via `gerarDados(seed)`), para a fila mostrar 2+ operadoras sem upload; o
   `POST /lotes` acrescenta. Ok?
4. Mapa de erros HTTP: `*_nao_encontrado` → 404; `estado_invalido`/`recurso_ja_existe` → 409; corpo
   inválido (Zod) → 400; `dominio` → 422; `falha_port`/`saida_llm_invalida`/`fonte_inexistente` →
   502. Ok?
5. `packages/core/src/index.ts` hoje exporta só `contracts` e `ports`. A API precisa importar
   também `application`, os fakes (wiring) e o gerador sintético (seed). Sugestão: exportar
   `application` e `adapters/fake` e `synthetic` no índice do core (a regra de camadas só proíbe
   `apps/api` importar `domain` diretamente). Ok?
