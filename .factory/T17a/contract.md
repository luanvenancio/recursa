# Contrato T17a

**Task**: T17a: HTTP — app Hono com wiring fake semeado: fila, gerar/aprovar/enviar recurso, pagamentos

**Spec references**
- docs Task 17a (editada com a aprovação do usuário): "`criarApp(deps)` em `apps/api` (Hono, validação Zod na borda), com wiring de adapters fake semeados pelo gerador. Endpoints: `GET /fila`, `GET /recursos`, `POST /recursos` (gerar), `POST /recursos/:id/aprovar`, `POST /recursos/:id/enviar`, `GET /pagamentos`. Mapa de erros: `*_nao_encontrado` 404; `estado_invalido`/`recurso_ja_existe` 409; corpo inválido (Zod) 400; `dominio` 422; `falha_port`/`saida_llm_invalida`/`fonte_inexistente` 502. Pronto quando: fluxo fila → gerar → aprovar → enviar → pagamentos passa por HTTP com os fakes; enviar sem aprovar devolve 409 (critério 6)."
- spec critério 6: "Um recurso não pode ser 'enviado' sem aprovação explícita da faturista (teste de application/http)."
- spec "Registro de pagamento": "Esse registro fica visível na fila/histórico da clínica."
- ARCHITECTURE: apps/api "converte request → chamada de application → response. Não contém regra de negócio"; importa de application/ports e adapters só no wiring; nunca de domain diretamente.

**Intent**: API HTTP fina sobre os casos de uso, com dados de demo semeados.

**Scope**: apps/api/src/{app.ts,wiring.ts,index.ts,app.test.ts}, packages/core/src/index.ts (exports). 5 arquivos, ~200 linhas.

**Decisões (minhas)**
- Respostas de erro: `{ erro: <ErroApp> }` com o status do mapa; corpo/rota inválidos (Zod, JSON malformado) 400.
- Wiring de demo: repositórios fake com contratos do gerador (`gerarDados(42)`), lotes salvos e conciliados via `conciliarLote`; relógio fake em "último envio + 10 dias" (fila ativa e reproduzível); LlmPort/OperadoraPort/PaymentPort fakes.
- Sucessos: `GET` 200, `POST /recursos` 201, aprovar/enviar 200.
- `/health` continua existindo.
- O índice do core passa a exportar `application`, os fakes necessários e o gerador (a regra de camadas só proíbe `apps/api` de importar `domain` diretamente).

**Assertions**
- A1: `GET /fila` 200 com itens de ≥2 operadoras ordenados por score desc
- A2: fluxo completo por HTTP: gerar (201, rascunho) → enviar sem aprovar (409, nada em /pagamentos) → aprovar (200) → enviar (200, respondido) → `GET /pagamentos` com 1 registro cuja taxa = round(valorPago × taxa do contrato) → item sai da fila → `GET /recursos` lista 1
- A3: corpo inválido ou JSON malformado em `POST /recursos` => 400; item inexistente => 404; aprovar/enviar recurso inexistente => 404; gerar duas vezes => 409
- A4: `bun run check` verde (fronteiras de camada: apps/api não importa domain)
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: upload de lote (T17c), parser XML (T17b), autenticação, front-end, CORS, persistência.
