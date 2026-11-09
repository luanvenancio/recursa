# T18 — perguntas (BLOCKED no triage)

A T18 (e as T19–T21 que vêm depois) é interface. A prova que o doc define é "verificação manual
com lote de erro injetado", mas a factory exige uma asserção automática que falhe antes e passe
depois. `apps/web` hoje é só um scaffold (`App.tsx` com o texto "Recursa"), sem runner de teste de
componente, sem cliente da API e sem proxy para a API. Além disso o spec não fixa layout nem textos.
Isso é decisão sua; proponho um caminho.

1. Estratégia de teste (sem inventar uma infra pesada): separar o que é lógica do que é pintura.
   - Lógica pura em `apps/web/src` testada com `bun test`: cliente tipado da API (com `fetch`
     injetado/fake), tradução de resposta em "modelo de tela" (ex.: lista de erros de XSD com linha
     e elemento, lista de violações com regra/guia/campo, estados carregando/aceito/rejeitado).
   - Pintura (componentes React) verificada por mim no navegador embutido (screenshot + leitura da
     página) contra a API real de demo, e registrada no log. Sem `@testing-library`/`happy-dom`.
   Ok? (Alternativa: adicionar `happy-dom` + `@testing-library/react` e testar componentes com
   `bun test`; custa deps novas e configuração.)
2. Divisão sugerida (você ajusta tasks.md e docs/tasks/mvp.tasks.md, como na T11/T13/T17):
   - T18a: base do front: proxy do Vite `/api` → API (porta 3000), tipos das respostas em `apps/web`
     (a web não pode importar `packages/core`, pela regra de camadas), cliente `fetch` tipado e
     modelos de tela, tudo com testes.
   - T18b: tela de upload: seleção do XML e do demonstrativo (JSON), envio para `POST /lotes`,
     resultado com erros de XSD (linha + elemento) e violações de contrato (regra, guia, campo), e
     lote aceito com resumo (glosas conciliadas, linhas do demonstrativo sem correspondência).
3. Direção visual e textos: não há referência no repo. Sugestão: app de página única em português,
   Tailwind, sóbrio (fundo claro, tipografia legível, vermelho/âmbar só para erro/alerta), navegação
   por seções (Upload, Fila, Recurso, Pagamentos) que as T19–T21 vão preencher. Ok, ou você tem um
   Figma/referência (há plugins de Figma disponíveis) ou preferências de marca?
4. Como o usuário fornece o lote na demo: o `POST /lotes` espera `{xml, demonstrativo}`. Sugestão:
   dois seletores de arquivo (`.xml` e `.json`) e um botão "Carregar exemplo" que baixa de um
   endpoint de demo (`GET /demo/lotes`) lotes do gerador, inclusive um com erro injetado, para a
   demo de 3 min não depender de arquivos no disco. Isso exige um endpoint novo na API (T17d).
   Ok, ou prefere só os seletores de arquivo?
