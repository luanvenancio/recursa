# Contrato T17d

**Task**: T17d: HTTP — GET /demo/lotes (exemplos do gerador, inclusive com erro injetado)

**Spec references**
- docs Task 17d (criada com a aprovação do usuário): "`GET /demo/lotes` devolve lotes de exemplo do gerador (`gerarDados`/`injetarErros`): cada item traz `{nome, descricao, xml, demonstrativo}`, incluindo um lote válido, um com erro de schema e um com violação de contrato, para a demo de 3 minutos não depender de arquivos. Pronto quando: os exemplos enviados a `POST /lotes` produzem aceito (201), rejeição por XSD (422) e rejeição por contrato (422), nesta ordem."
- spec "Roteiro da demo" passo 2: "Upload do lote XML TISS 4.03.00 + demonstrativo. Sistema valida contra XSD da ANS e contra regras de contrato, mostra erros se houver (usar um lote com erro injetado para provar a validação)."
- docs/data/synthetic.md: dados 100% sintéticos, erros injetados e rotulados.

**Intent**: exemplos prontos e coerentes com o gerador para alimentar o botão "Carregar exemplo".

**Scope**: apps/api/src/{wiring.ts,app.ts,demo.test.ts}. 3 arquivos, ~70 linhas.

**Decisões (minhas)**
- Quatro exemplos, nesta ordem: lote válido, erro de schema, prazo vencido, campo obrigatório ausente (os dois últimos são as duas violações de contrato do gerador). Cada um com `id`, `nome`, `descricao`, `xml`, `demonstrativo`.
- Os lotes usados como exemplo NÃO são pré-carregados na demo: os ids de item do gerador (`<guia>-I<seq>`) são iguais aos do lote pré-carregado, então carregar o exemplo duplicaria itens na fila. A demo continua pré-carregando os demais lotes (fila com ≥2 operadoras).
- Resposta: `{ exemplos: [...] }`; dados vêm do wiring (a rota é fina).

**Assertions**
- A1: `GET /demo/lotes` 200 com os 4 exemplos na ordem, campos preenchidos, XML com `ENVIO_LOTE_GUIAS`
- A2: enviados em ordem a `POST /lotes`: 201 aceito; 422 com `xsd.valid:false`; 422 com `xsd.valid:true` e violação `prazo_envio`; 422 com `xsd.valid:true` e violação `campo_obrigatorio`
- A3: após carregar o exemplo válido, a fila ganha itens e não há `itemId` repetido
- A4: `bun run check` verde (testes antigos da fila com ≥2 operadoras seguem passando)
Testes novos falham hoje (rota inexistente).

**Non-goals**: tela web (T18b), geração aleatória por requisição, outros tipos de erro.
