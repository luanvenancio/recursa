# Recursa

Recuperação de recebíveis de convênio para clínicas médias. Hack Brasil 2026,
trilha Pagamentos & finanças. Entrega: 30/11/2026 23h59.

Dados 100% sintéticos. Nenhum dado pessoal real. Ver docs/data/synthetic.md.

## Comandos

```bash
bun install          # instalar dependências (quando houver package.json)
bun test             # testes de todos os workspaces
bun run lint         # Biome lint
bun run format       # Biome format
bun run check        # dependency-cruiser (fronteiras de camada)
bun run dev:api      # apps/api em watch
bun run dev:web      # apps/web (Vite)
```

Nunca use npm/npx. Sempre bun.

## Checks

- Test: `bun test`
- Types: `bun run typecheck`
- Lint: `bun run lint`
- Fronteiras de camada: `bun run depcruise`
- Tudo junto (usado pela skill `/factory` e pelo hook Stop): `bun run check`

## Factory (`/factory`)

Skill em `.claude/skills/factory` para implementar uma task por vez de
`tasks.md` (checklist na raiz) contra `spec.md` (cópia de
docs/spec/mvp.spec.md — não editar `spec.md` direto, editar o original em
docs/ e re-copiar). `tasks.md` espelha a ordem de
`docs/tasks/mvp.tasks.md`, que tem o detalhe de cada task (Objetivo/Pronto
quando/Prova). Uso: `/factory next` ou `/factory T03`. Para rodar várias
tasks sem supervisão: `./run-tasks.sh 3`. Nunca commitar/mesclar automático
além do que a skill já faz (branch `factory/work`, sem push).

## Workspaces

- `apps/api` — Hono, HTTP, validação Zod na borda.
- `apps/web` — React + Vite + Tailwind + Radix + Motion.
- `packages/core` — domínio + aplicação. Puro, sem I/O, sem async, sem throw
  para erro esperado (Result com `_tag`).

Ver docs/ARCHITECTURE.md para regras de import e onde fica cada coisa.

## Ordem de trabalho

Siga docs/tasks/mvp.tasks.md. Contracts → domain → ports + fake → app →
adapters reais → http → web. Cada task tem critério de pronto e comando que
prova. Tasks marcadas [CORTE] podem ser cortadas se faltar tempo. Domínio e
seus testes nunca são cortados.

Task 01 é um spike: provar que o XSD 4.03.00 da ANS valida dentro do Bun
antes de qualquer outra coisa.

## Regras de domínio (não reabrir sem perguntar)

- Domínio puro, síncrono, sem I/O. Toda saída do LlmPort passa por Zod antes
  de entrar no domínio.
- O LLM só redige texto. O domínio decide o que é fato, regra e cláusula
  citável. Cada afirmação do recurso cita uma fonte verificável.
- Toda integração externa é um port com adapter fake primeiro:
  `LlmPort`, `OperadoraPort`, `PaymentPort`, `RepositoryPorts`, `Clock`.
- A faturista aprova o recurso antes de "enviar". Nunca envio real a
  operadora de verdade.

## Fora do escopo (não implementar)

- Glosa técnica e qualquer julgamento clínico.
- Integração real com portal de operadora.
- Envio real de recurso.
- Login multiusuário.

Ver docs/spec/mvp.spec.md para critérios de aceite completos.

## Documentos

- docs/ARCHITECTURE.md — camadas, ports, regras de import.
- docs/spec/mvp.spec.md — objetivo, roteiro de demo, critérios de aceite.
- docs/data/synthetic.md — gerador de dados sintéticos e erros injetados.
- docs/tasks/mvp.tasks.md — lista de tasks ordenada com critério de pronto.

## Decisões já tomadas (não reabrir sem perguntar)

- TypeScript estrito. Bun como runtime e gerenciador.
- API em Hono, validação Zod, testes `bun test`, lint/format Biome,
  fronteiras de camada com dependency-cruiser.
- XML: fast-xml-parser para ler, xmllint-wasm para validar contra XSD.
- Ports & adapters para tudo externo, adapter fake sempre primeiro.
- Score da fila de recurso é composto (motivo de glosa + histórico
  cliínica-operadora + reincidência), não uma tabela única por código.
- OperadoraPort simulado decide pago/negado no momento da criação do
  recurso (sem simulação de passagem de dias).
- Taxa de êxito é configurável por contrato (clínica × operadora), não uma
  constante global.
- Demo cobre 1 clínica, 2-3 operadoras sintéticas, múltiplos lotes.
