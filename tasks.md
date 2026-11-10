<!--
Checklist consumido pela skill /factory. Fonte de detalhe (Objetivo/Pronto
quando/Prova) de cada task: docs/tasks/mvp.tasks.md. Não editar spec.md
(cópia de docs/spec/mvp.spec.md); se precisar mudar o spec, edite
docs/spec/mvp.spec.md e re-copie para spec.md.
-->

# Tasks — Recursa (checklist da factory)

Ordem: contracts → domain → ports + fake → app → adapters reais → http →
web. Domínio e seus testes nunca são cortados. Detalhe completo de cada
task em `docs/tasks/mvp.tasks.md` (mesma ordem, mesmo ID).

- [x] T01: Spike XSD 4.03.00 valida dentro do Bun (`bun run scripts/spike-xsd.ts`)
- [x] T02: Contracts — tipos e schemas Zod compartilhados em packages/core/src/contracts
- [x] T03: Domain — conciliação faturado × glosado (4 categorias)
- [x] T04: Domain — score da fila de recurso (valor × chance × urgência)
- [x] T05: Domain — validação de regras de contrato sintéticas
- [x] T06: Domain — montagem de fatos citáveis para o recurso
- [x] T07: Ports — LlmPort, OperadoraPort, PaymentPort, RepositoryPorts, Clock + schema Zod
- [x] T08: Adapter fake — LlmPort determinístico (template, sem rede)
- [x] T09: Adapter fake — OperadoraPort determinístico
- [x] T10: Adapter fake — PaymentPort + RepositoryPorts + Clock em memória
- [x] T11a: Gerador sintético — seed, contratos, lotes/guias (objetos Lote), demonstrativo e gabarito de conciliação
- [x] T11b: Gerador sintético — serializar Lote para XML TISS 4.03.00 válido no XSD (guia SP/SADT)
- [x] T11c: Gerador sintético — erros injetados (schema e contrato) + gabarito de validação
- [x] T12: Script de precisão/recall contra o gabarito
- [x] T13a: Application — validarLote (contrato + ValidadorXmlPort) e conciliarLote
- [x] T13b: Application — montarFilaRecurso (Recurso ganha resultado/valorPago)
- [x] T13c: Application — gerarRecurso (fatos, LlmPort, Zod, rascunho)
- [x] T13d: Application — aprovarRecurso e enviarRecurso (OperadoraPort, PaymentPort, taxa)
- [ ] T14: [CORTE] Adapter real — LlmPort via provider configurável
- [ ] T15: [CORTE] Adapter real — PaymentPort via AbacatePay sandbox
- [ ] T16: [CORTE] Adapter real — RepositoryPorts com Postgres
- [x] T17a: HTTP — app Hono com wiring fake semeado: fila, gerar/aprovar/enviar recurso, pagamentos
- [x] T17b: Parser XML TISS → Lote (fast-xml-parser, puro em packages/core)
- [x] T17c: HTTP — POST /lotes (XML + demonstrativo JSON), ValidadorXmlPort real com xmllint-wasm
- [x] T17d: HTTP — GET /demo/lotes (exemplos do gerador, inclusive com erro injetado)
- [x] T18a: Web — base: proxy /api, tipos das respostas, cliente tipado e modelos de tela (testados)
- [x] T18b: Web — tela de upload e validação do lote (XSD e contrato), com exemplos da demo
- [x] T19: Web — fila de recurso
- [x] T20: Web — geração, revisão e aprovação do recurso
- [ ] T21: Web — resultado do pagamento e taxa de êxito
- [ ] T22: [CORTE] Polish de interface
- [ ] T23: Roteiro e gravação do vídeo de demo
