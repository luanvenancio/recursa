# Contrato T17c

**Task**: T17c: HTTP — POST /lotes (XML + demonstrativo JSON), ValidadorXmlPort real com xmllint-wasm

**Spec references**
- docs Task 17c (editada com a aprovação do usuário): "`POST /lotes` recebe o XML TISS e o demonstrativo em JSON (array de `ItemDemonstrativo`), usa o parser (T17b), um adapter real de `ValidadorXmlPort` com `xmllint-wasm` em `apps/api`, `validarLote` e `conciliarLote`. Pronto quando: lote com erro de schema e lote com violação de contrato devolvem a rejeição com localização/regra (critérios 1 e 2); lote válido é aceito, conciliado e aparece na fila."
- spec critério 1: "Um lote XML com erro de schema injetado é rejeitado pela validação XSD, com a localização do erro reportada."
- spec critério 2: "Um lote XML válido no schema, mas violando uma regra de contrato sintética (ex: prazo), é aceito no XSD e rejeitado pela regra de contrato, com a regra violada identificada."
- spec "Validação pré-envio": reportar cada violação com localização e regra violada; demo passo 2 (upload do lote XML + demonstrativo).

**Intent**: receber o lote por HTTP, validar (XSD + contrato), conciliar e deixar as glosas na fila.

**Scope**: packages/core/src/application/{receber-lote.ts,erros.ts,index.ts}, packages/core/src/index.ts (exports do gerador de erros/XML p/ testes), apps/api/src/{validador-xsd.ts,wiring.ts,app.ts,lotes.test.ts}, apps/api/package.json (+xmllint-wasm). ~9 arquivos, ~200 linhas de código.

**Decisões (minhas)**
- Orquestração fica na application (`receberLote`): ler XML → identificar operadora/clínica → `validarLote` → se aceito, `conciliarLote`. A API só valida o corpo, aplica limite de tamanho e traduz erros.
- XML que não dá para ler (malformado ou fora da estrutura esperada) não vira erro HTTP seco: responde 422 `{aceito:false, xsd:{valid,erros}, violacoes:[], leitura:<erro>}` com os erros do XSD (localização), que é o que o critério 1 pede.
- Resolução registroANS → (clinicaId, operadoraId) é uma função injetada (`identificar`), montada no wiring a partir das operadoras do gerador; registro desconhecido => erro `operadora_desconhecida` (422). Não há port de cadastro de operadoras (fora do escopo).
- Adapter XSD em `apps/api/src/validador-xsd.ts` (lê os XSDs de `fixtures/xsd/tiss-4.03.00`); duplica ~25 linhas de `scripts/spike-xsd.ts` porque `rootDir` da API é `src`.
- Corpo: `{xml: string, demonstrativo: [{guiaNumero, codigoProcedimento, valorPago (int ≥0), codigoGlosa?}]}`; limite de 2 MB (413).
- `criarDepsDemo(seed, {semLotes})` permite subir a demo sem lotes pré-carregados para testar o upload sem colisão de ids.
- Status: aceito 201; rejeitado 422; corpo inválido 400; grande demais 413; erros de aplicação pelo mapa existente.

**Assertions**
- A1: lote válido do gerador (XSD real) => 201 `aceito:true`, glosas conciliadas == gabarito, e as glosas aparecem em `GET /fila`
- A2 (critério 1): lote com erro de schema => 422 `xsd.valid:false`, algum erro cita o elemento rotulado e traz linha; nada persistido (fila vazia, lote não salvo)
- A3 (critério 2): lotes com violação de contrato (prazo e campo ausente) => 422, `xsd.valid:true`, regras/guias/campos == rótulo; fila vazia
- A4: corpo inválido => 400; registro ANS desconhecido => 422 `operadora_desconhecida`; XML malformado => 422 `aceito:false` com `leitura`; corpo > 2 MB => 413
- A5: `bun run check` verde (API continua sem importar `domain`)
Testes novos falham hoje (rota/módulos inexistentes).

**Non-goals**: parser de demonstrativo em XML, upload multipart, persistência real, front-end (T18), autenticação.
