# Contrato T18a

**Task**: T18a: Web — base: proxy /api, tipos das respostas, cliente tipado e modelos de tela (testados)

**Spec references**
- docs Task 18a (editada com a aprovação do usuário): "em `apps/web`: proxy do Vite `/api` → API (porta 3000); tipos das respostas da API (a web não importa `packages/core`); cliente `fetch` tipado com `fetch` injetável; modelos de tela puros (ex.: erros de XSD com linha e elemento, violações com regra/guia/campo, estados carregando/aceito/rejeitado). A parte visual é verificada no navegador embutido contra a API de demo e registrada no log. Pronto quando: a lógica acima é testada com `bun test apps/web` e o app carrega no navegador chamando a API pelo proxy."
- ARCHITECTURE: "apps/web: React. Chama apps/api via fetch. Não acessa packages/core diretamente." (regra de camadas: `apps/web` não importa `packages/core`).
- spec "Validação pré-envio": "Reportar cada violação com localização no XML (guia, campo) e a regra violada."; critérios 1 e 2.

**Intent**: a camada de dados do front (cliente + modelos) pronta e testada para as telas T18b–T21.

**Scope**: apps/web/src/{api.ts,api.test.ts,modelos.ts,modelos.test.ts,App.tsx}, apps/web/vite.config.ts. 6 arquivos, ~200 linhas.

**Decisões (minhas)**
- `api.ts` reúne tipos das respostas e `criarCliente(fetchImpl?, base = "/api")`; respostas viram `RespostaApi<T>` = `{ok:true,status,dados} | {ok:false,status,erro}` sem lançar; falha de rede => erro `rede`; corpo não-JSON => `resposta_invalida`.
- Rejeição de lote (422 com `aceito:false`) é um resultado válido (`ok:true`); 422 com `{erro}` (ex.: operadora desconhecida) é `ok:false`.
- `modelos.ts`: `modeloResultadoLote` (estado: aceito | rejeitado_xsd | rejeitado_contrato | ilegivel; erros de XSD com linha e elemento extraído da mensagem; violações com rótulo em português e localização "guia X · campo Y"; resumo do aceito) e `mensagemDeErro` (texto em português por tipo de erro da API).
- Proxy do Vite: `/api` → `http://localhost:3000` removendo o prefixo (a API Hono não tem `/api`).
- `App.tsx` ganha só uma verificação de saúde da API (`GET /health` pelo proxy) para provar a ligação no navegador; as telas reais são T18b+.
- Os testes usam `/// <reference types="bun" />` porque o `tsconfig` do web restringe `types` (e editar config de tipos é proibido pela factory).

**Assertions**
- A1 (cliente): URLs/métodos/corpos corretos para fila, recursos, gerar, aprovar, enviar, pagamentos, lote, exemplos e saúde
- A2: 201 e 422-rejeição de lote => `ok:true`; 422 `{erro}` => `ok:false` com `tipo`; falha de rede => `rede`; não-JSON => `resposta_invalida`
- A3 (modelos): mensagem real do xmllint vira `{linha, elemento}`; violações de prazo e campo viram rótulo + localização; estados `aceito`, `rejeitado_xsd`, `rejeitado_contrato`, `ilegivel`
- A4: `mensagemDeErro` cobre todos os tipos de erro da API em português
- A5: `bun run check` verde; `apps/web` não importa `packages/core`
- A6 (manual, no log): `bun run dev:api` + `bun run dev:web`, página mostra "API: ok" via proxy no navegador embutido
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: telas de upload/fila/recurso/pagamento (T18b–T21), estilos finais, roteamento.
