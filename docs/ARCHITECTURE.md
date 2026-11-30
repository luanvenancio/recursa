# Arquitetura — Recursa

## Camadas

```
apps/web  ----->  apps/api  ----->  packages/core (application)  ----->  packages/core (domain)
                                            |
                                            v
                                     packages/core (ports)
                                            ^
                                            |
                                   adapters (fake | real)
```

- **domain** (`packages/core/src/domain`): entidades, value objects, regras
  de negócio, cálculo de score, Result (`_tag: "ok" | "erro"`). Sem I/O, sem
  `async`, sem `throw` para erro esperado. 100% testável com `bun test` sem
  mocks.
- **application** (`packages/core/src/application`): casos de uso. Orquestra
  domain + ports. Pode ser `async` (ports são async), mas não contém regra de
  negócio — só sequenciamento e tradução de erro de port para Result de
  domínio.
- **ports** (`packages/core/src/ports`): interfaces `LlmPort`,
  `OperadoraPort`, `PaymentPort`, `RepositoryPorts`, `Clock`. Nenhuma
  implementação aqui, só tipos e contratos (incluindo os schemas Zod da
  saída do LlmPort).
- **adapters** (`packages/core/src/adapters`): implementações de port.
  Subpastas `fake/` e `real/`. `fake/` não depende de nada externo e é usada
  em testes e no MVP por padrão. `real/` é adicionada quando o fluxo com o
  fake já está verde.
- **apps/api**: Hono + Zod na borda HTTP. Converte request → chamada de
  application → response. Não contém regra de negócio.
- **apps/web**: React. Chama apps/api via fetch. Não acessa packages/core
  diretamente.

## Regras de import (dependency-cruiser)

- `domain` não importa de `application`, `ports`, `adapters`, `apps/*`.
- `application` importa de `domain` e `ports`. Nunca de `adapters` ou
  `apps/*` diretamente (recebe adapters via injeção de dependência no
  wiring da API).
- `adapters` importa de `ports` e `domain` (para tipos). Nunca de
  `application`.
- `apps/api` importa de `application`, `ports` (para tipos) e `adapters`
  (só no wiring de inicialização). Nunca de `domain` diretamente.
- `apps/web` não importa de `packages/core`. Só consome a API HTTP.
- Nenhum import circular entre pastas de `packages/core`.

Essas regras ficam codificadas em `.dependency-cruiser.cjs` na raiz; `bun run
check` falha o build se violadas.

## Ports e onde cada coisa mora

| Port             | Responsabilidade                                        | Fake primeiro                                    |
|------------------|-----------------------------------------------------------|---------------------------------------------------|
| `LlmPort`        | Redigir carta de recurso a partir de fatos já decididos pelo domínio. | Fake determinístico (template, sem rede). Real: Gemini quando `GEMINI_API_KEY` existe; `LLM_PROVEDOR=template` força o fake. |
| `ValidadorXmlPort` | Validar o lote XML TISS contra o XSD 4.03.00 da ANS.   | Fake nos testes; real com xmllint-wasm em `apps/api/src/validador-xsd.ts`. |
| `OperadoraPort`  | Simular resposta da operadora a um recurso enviado (pago/negado, valor). | Só fake, com regras sintéticas por motivo de glosa + histórico. |
| `PaymentPort`    | Registrar cobrança da taxa de êxito sobre valor pago.    | Só fake, em memória. |
| `RepositoryPorts`| Persistência de lotes, guias, glosas, recursos, contratos.| Só fake, em memória com seed sintético. |
| `Clock`          | Hora/data atual, para prazos e timestamps.                | Fake controlável (a demo fixa a data). |

## Fluxo de dados (visão de aplicação)

1. Upload de lote XML TISS + demonstrativo → valida XSD → valida regras de
   contrato → persiste (RepositoryPorts).
2. Conciliação: casa guia faturada com item glosado do demonstrativo.
3. Score de fila: domínio calcula `valor × chance × urgência` por glosa,
   usando motivo de glosa, histórico clínica-operadora e reincidência
   (dados do contrato e do histórico sintético, via RepositoryPorts).
4. Geração de recurso: application monta fatos citáveis (guia, regra,
   cláusula) e chama `LlmPort` só para redigir. Saída do LLM validada por
   Zod antes de qualquer uso.
5. Aprovação da faturista → "envio" simulado → `OperadoraPort` decide
   pago/negado imediatamente → `PaymentPort` registra taxa de êxito sobre
   valor pago, usando a taxa configurada no contrato clínica-operadora.

## O que NÃO existe no MVP

- Fila/job assíncrono de reconciliação por tempo. Decisões do
  `OperadoraPort` fake são síncronas, no momento da criação do recurso.
- Autenticação multiusuário.
- Chamada real a portal de operadora.
