# Tasks MVP — Recursa

Ordem: contracts → domain → ports + fake → app → adapters reais → http →
web. [CORTE] = pode ser cortada se faltar tempo. Domínio e seus testes
**nunca** são cortados.

## Task 01 — Spike: XSD 4.03.00 valida dentro do Bun

**Objetivo**: provar, antes de qualquer outra task, que `xmllint-wasm`
consegue validar um XML TISS contra o XSD oficial 4.03.00 da ANS, rodando
dentro do Bun.
**Pronto quando**: um script standalone carrega o XSD, valida um XML
sintético válido (passa) e um XML sintético com erro de schema (falha com
mensagem de erro útil).
**Prova**: `bun run scripts/spike-xsd.ts` imprime PASS/FAIL para os dois
casos e sai com código 0.

## Task 02 — Contracts: tipos e schemas Zod compartilhados

**Objetivo**: definir em `packages/core/src/contracts` os tipos de domínio
(Guia, ItemFaturado, Glosa, Recurso, Contrato, Lote) e os schemas Zod da
saída do LlmPort.
**Pronto quando**: tipos exportados, sem lógica, sem I/O.
**Prova**: `bun run check` (dependency-cruiser) passa sem violação.

## Task 03 — Domain: conciliação faturado × glosado

**Objetivo**: função pura que recebe itens faturados + itens do
demonstrativo e classifica cada um (pago integral, pago parcial, glosado
integral, não encontrado).
**Pronto quando**: cobre os 4 casos com testes de domínio, Result com
`_tag`, sem I/O.
**Prova**: `bun test packages/core/src/domain/conciliacao`

## Task 04 — Domain: score da fila de recurso

**Objetivo**: função pura que calcula `valor × chance × urgência` por item
glosado, usando motivo de glosa + histórico clínica-operadora +
reincidência, e ordena a fila de forma estável e reprodutível.
**Pronto quando**: mesmo input produz mesma ordem; testes cobrem urgência
no prazo e após o prazo (item expira).
**Prova**: `bun test packages/core/src/domain/fila`

## Task 05 — Domain: validação de regras de contrato

**Objetivo**: função pura que valida um lote parseado contra as regras de
contrato sintéticas (prazo de envio, campos obrigatórios por operadora).
**Pronto quando**: retorna lista de violações com guia/campo/regra.
**Prova**: `bun test packages/core/src/domain/validacao-contrato`

## Task 06 — Domain: montagem de fatos citáveis para o recurso

**Objetivo**: função pura que, dado um item glosado, monta o conjunto de
fatos/regras/cláusulas que podem ser citados no recurso (sem gerar texto).
**Pronto quando**: saída é uma lista estruturada, testável, sem depender
do LlmPort.
**Prova**: `bun test packages/core/src/domain/fatos-recurso`

## Task 07 — Ports: definição + schemas Zod de saída

**Objetivo**: declarar `LlmPort`, `OperadoraPort`, `PaymentPort`,
`RepositoryPorts`, `Clock` em `packages/core/src/ports`, incluindo o schema
Zod da saída esperada do LlmPort (carta + XML + lista de citações).
**Pronto quando**: só tipos/interfaces, nenhuma implementação.
**Prova**: `bun run check` passa.

## Task 08 — Adapter fake: LlmPort determinístico

**Objetivo**: adapter que monta a carta/XML por template a partir dos
fatos (Task 06), sem chamada de rede, garantindo que toda afirmação cita
um fato recebido.
**Pronto quando**: saída sempre passa no schema Zod da Task 07; teste
verifica que cada frase referencia um fato existente.
**Prova**: `bun test packages/core/src/adapters/fake/llm`

## Task 09 — Adapter fake: OperadoraPort

**Objetivo**: adapter que decide pago/negado/valor pago de forma
determinística e síncrona a partir de regras sintéticas por motivo de
glosa (sem simulação de passagem de dias, decisão imediata).
**Pronto quando**: mesma seed/input produz mesma decisão.
**Prova**: `bun test packages/core/src/adapters/fake/operadora`

## Task 10 — Adapter fake: PaymentPort + RepositoryPorts + Clock

**Objetivo**: adapters em memória. `PaymentPort` fake registra taxa de
êxito usando a taxa do contrato clínica-operadora. `RepositoryPorts` fake
tem seed sintético (reusa gerador de docs/data/synthetic.md).
**Pronto quando**: `taxaRegistrada == valorPago * taxaDoContrato`.
**Prova**: `bun test packages/core/src/adapters/fake`

## Task 11a — Gerador sintético: dados e gabarito de conciliação

**Objetivo**: em `packages/core/src/synthetic` (puro, sem I/O), gerador
determinístico por seed de: contratos clínica-operadora (2-3 operadoras
fictícias, prazo de recurso, taxa de êxito, regras de contrato), lotes e
guias como objetos `Lote` (~20-40 guias por lote, múltiplos lotes por
operadora), demonstrativo (`ItemDemonstrativo`: pago integral, parcial,
glosado integral, omitido) com motivos ANS parametrizáveis por operadora, e
o gabarito de conciliação lado a lado.
**Pronto quando**: mesma seed produz os mesmos dados e gabarito; dados
seguem as regras inegociáveis de docs/data/synthetic.md.
**Prova**: `bun test packages/core/src/synthetic`

## Task 11b — Gerador sintético: XML TISS 4.03.00 válido

**Objetivo**: serializar um `Lote` gerado para XML TISS 4.03.00 (apenas guia
SP/SADT em `loteGuias`) que valide contra o XSD oficial.
**Pronto quando**: lotes gerados por várias seeds passam na validação XSD
(`xmllint-wasm`, só em testes/scripts).
**Prova**: `bun test scripts` ou teste equivalente que valida N seeds.

## Task 11c — Gerador sintético: erros injetados e gabarito de validação

**Objetivo**: mutar parte dos lotes de forma rotulada: 3 erros de schema
(remover campo obrigatório, trocar valor de campo, versão `Padrao` inválida,
escolhidos pela seed) e violações de regra de contrato (prazo de envio
vencido, campo obrigatório da operadora ausente); gabarito de validação por
lote/guia.
**Pronto quando**: lotes com erro de schema falham no XSD, lotes com
violação de contrato passam no XSD e falham na regra, lotes sem erro passam
em ambas; mesma seed, mesmo resultado.
**Prova**: `bun test` do gerador + validadores sobre N seeds.

## Task 12 — Script de precisão/recall

**Objetivo**: rodar validação XSD, validação de contrato e conciliação do
domínio contra N seeds do gerador e comparar com o gabarito.
**Pronto quando**: imprime precisão/recall por categoria; 100% nas
validações determinísticas (meta do mvp.spec.md).
**Prova**: `bun run scripts/medir-precisao.ts`

## Task 13a — Application: validarLote e conciliarLote

**Objetivo**: casos de uso em `packages/core/src/application`. `validarLote`
roda o XSD pelo novo port `ValidadorXmlPort` (`validar(xml) -> {valid,
erros[]}`, com fake no core e adapter real fora do core que envolve o
spike) e as regras de contrato (T05); `conciliarLote` concilia (T03) e
persiste as glosas.
**Pronto quando**: ambos testáveis só com adapters fake, sem regra de
negócio nova fora do domain; erros de port viram `Result` com `_tag`.
**Prova**: `bun test packages/core/src/application`

## Task 13b — Application: montarFilaRecurso

**Objetivo**: `Recurso` ganha `resultado?: "pago" | "negado"` e
`valorPago?`, e `StatusRecurso` ganha `"respondido"` (campos opcionais).
`montarFilaRecurso` lê glosas, contrato, histórico e reincidência (derivados
dos recursos respondidos no repositório: histórico = recursos/êxitos da
clínica-operadora; reincidência = recursos anteriores do mesmo código),
usa o score da T04 e devolve fila ativa + expirados.
**Pronto quando**: fila com 2+ operadoras ordenada e reproduzível usando só
adapters fake; sem escrita nova nos ports.
**Prova**: `bun test packages/core/src/application`

## Task 13c — Application: gerarRecurso

**Objetivo**: monta os fatos (T06), chama o `LlmPort`, valida a saída com
`recursoLlmSaidaSchema` e grava o recurso como rascunho.
**Pronto quando**: toda fonte citada existe no conjunto de fatos (critério
5); saída inválida do LLM vira erro de domínio, nunca entra no repositório.
**Prova**: `bun test packages/core/src/application`

## Task 13d — Application: aprovarRecurso e enviarRecurso

**Objetivo**: `aprovarRecurso` e `enviarRecurso` (só envia recurso aprovado
— critério 6). O envio chama o `OperadoraPort`, grava o resultado no
recurso (status `respondido`) e chama o `PaymentPort.registrarTaxaExito`
com a taxa do contrato, persistindo o retorno uma única vez com
`pagamentos.salvar`.
**Pronto quando**: `taxaRegistrada == valorPago × taxaDoContrato` usando o
contrato clínica-operadora correspondente (critério 7); recurso não
aprovado não é enviado.
**Prova**: `bun test packages/core/src/application`

## Task 14 — [CORTE] Adapter real: LlmPort via provider configurável

**Objetivo**: adapter real escolhido por variável de ambiente, chamando um
provider de LLM, saída ainda validada pelo schema Zod da Task 07.
**Pronto quando**: troca de adapter fake→real não exige mudança em
application nem domain.
**Prova**: `bun test packages/core/src/adapters/real/llm` (com fixture de
resposta gravada, sem chamada de rede real no CI).

## Task 15 — [CORTE] Adapter real: PaymentPort via AbacatePay sandbox

**Objetivo**: adapter real contra o sandbox do AbacatePay.
**Pronto quando**: registra cobrança real no sandbox para um pagamento de
teste.
**Prova**: teste manual documentado (sandbox não é determinístico para
`bun test` automatizado).

## Task 16 — [CORTE] Adapter real: RepositoryPorts com Postgres

**Objetivo**: trocar o RepositoryPorts fake por Postgres, só depois do
fluxo estar verde fim a fim com o fake.
**Pronto quando**: mesmos testes de application passam com o adapter
Postgres.
**Prova**: `bun test` com `DATABASE_URL` apontando para Postgres local.

## Task 17a — HTTP: app Hono com wiring fake semeado

**Objetivo**: `criarApp(deps)` em `apps/api` (Hono, validação Zod na borda),
com wiring de adapters fake semeados pelo gerador (`gerarDados`: contratos,
3 operadoras e lotes já conciliados). Endpoints: `GET /fila`, `GET /recursos`,
`POST /recursos` (gerar), `POST /recursos/:id/aprovar`,
`POST /recursos/:id/enviar`, `GET /pagamentos`. O índice de
`packages/core` passa a exportar `application`, `adapters/fake` e `synthetic`.
Mapa de erros: `*_nao_encontrado` 404; `estado_invalido`/`recurso_ja_existe`
409; corpo inválido (Zod) 400; `dominio` 422; `falha_port`/`saida_llm_invalida`/
`fonte_inexistente` 502.
**Pronto quando**: fluxo fila → gerar → aprovar → enviar → pagamentos passa
por HTTP com os fakes; enviar sem aprovar devolve 409 (critério 6).
**Prova**: `bun test apps/api`

## Task 17b — Parser XML TISS → Lote

**Objetivo**: função pura em `packages/core` (com `fast-xml-parser`) que lê o
`mensagemTISS` (ENVIO_LOTE_GUIAS, guias SP/SADT) e devolve um `Lote`: id,
competência, data de envio, guias, itens (procedimento, valor) e os campos
usados nas regras (`numeroCarteira`, `registroANS`, `indicacaoClinica`).
**Pronto quando**: para lotes do gerador, `parse(serializarLoteXml(lote))`
equivale ao lote original; XML malformado devolve `Result` de erro.
**Prova**: `bun test packages/core/src/synthetic` (ou pasta do parser)

## Task 17c — HTTP: upload de lote

**Objetivo**: `POST /lotes` recebe o XML TISS e o demonstrativo em JSON
(array de `ItemDemonstrativo`), usa o parser (T17b), um adapter real de
`ValidadorXmlPort` com `xmllint-wasm` em `apps/api`, `validarLote` e
`conciliarLote`.
**Pronto quando**: lote com erro de schema e lote com violação de contrato
devolvem a rejeição com localização/regra (critérios 1 e 2); lote válido é
aceito, conciliado e aparece na fila.
**Prova**: `bun test apps/api`

## Task 17d — HTTP: exemplos de lote para a demo

**Objetivo**: `GET /demo/lotes` devolve lotes de exemplo do gerador
(`gerarDados`/`injetarErros`): cada item traz `{nome, descricao, xml,
demonstrativo}`, incluindo um lote válido, um com erro de schema e um com
violação de contrato, para a demo de 3 minutos não depender de arquivos.
**Pronto quando**: os exemplos enviados a `POST /lotes` produzem aceito (201),
rejeição por XSD (422) e rejeição por contrato (422), nesta ordem.
**Prova**: `bun test apps/api`

## Task 18a — Web: base do front

**Objetivo**: em `apps/web`: proxy do Vite `/api` → API (porta 3000); tipos
das respostas da API (a web não importa `packages/core`); cliente `fetch`
tipado com `fetch` injetável; modelos de tela puros (ex.: erros de XSD com
linha e elemento, violações com regra/guia/campo, estados
carregando/aceito/rejeitado). A parte visual é verificada no navegador
embutido contra a API de demo (screenshot + leitura da página) e registrada
no log.
**Pronto quando**: a lógica acima é testada com `bun test apps/web` e o app
carrega no navegador chamando a API pelo proxy.
**Prova**: `bun test apps/web` + `bun run dev:web` com `bun run dev:api`.

## Task 18b — Web: tela de upload e validação do lote

**Objetivo**: app de página única em português (Tailwind, sóbrio: fundo claro,
vermelho/âmbar só para erro/alerta) com navegação por seções (Upload, Fila,
Recurso, Pagamentos). A seção Upload tem seletores de arquivo (`.xml` e
`.json`) e o botão "Carregar exemplo" (T17d), envia para `POST /lotes` e
mostra erros de XSD (linha + elemento), violações de contrato (regra, guia,
campo) e, para lote aceito, o resumo (glosas conciliadas, linhas do
demonstrativo sem correspondência).
**Pronto quando**: erro de validação aparece com localização clara, com um
lote de erro injetado, verificado no navegador.
**Prova**: `bun run dev:web` + verificação manual com lote de erro injetado
(e `bun test apps/web` para os modelos de tela).

## Task 19 — Web: fila de recurso

**Objetivo**: tela da fila ordenada por score, com indicação visual de
urgência (dias até o prazo).
**Pronto quando**: ordem da UI bate com a ordem do domain.
**Prova**: verificação manual + `bun test apps/web` (se houver teste de
componente).

## Task 20 — Web: geração, revisão e aprovação do recurso

**Objetivo**: tela que mostra os fatos citados, o texto gerado, e exige
aprovação explícita da faturista antes de "enviar".
**Pronto quando**: não é possível enviar sem clicar em aprovar.
**Prova**: verificação manual.

## Task 21 — Web: resultado do pagamento e taxa de êxito

**Objetivo**: tela que mostra a resposta simulada da operadora e a taxa de
êxito cobrada.
**Pronto quando**: valor da taxa bate com `valorPago × taxaDoContrato`.
**Prova**: verificação manual.

## Task 22 — [CORTE] Polish de interface

**Objetivo**: motion, estados de carregamento, vazio e erro, consistência
visual Radix/Tailwind — a interface é diferencial do projeto.
**Pronto quando**: transições e estados cobrem os fluxos principais sem
telas quebradas.
**Prova**: verificação manual.

## Task 23 — Roteiro e gravação do vídeo de demo

**Objetivo**: gravar o vídeo de até 3 min seguindo o roteiro de
docs/spec/mvp.spec.md.
**Pronto quando**: vídeo cobre os 6 pontos do roteiro dentro do tempo.
**Prova**: vídeo publicado, link no README.
