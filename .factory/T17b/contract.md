# Contrato T17b

**Task**: T17b: Parser XML TISS → Lote (fast-xml-parser, puro em packages/core)

**Spec references**
- docs Task 17b (editada com a aprovação do usuário): "função pura em `packages/core` (com `fast-xml-parser`) que lê o `mensagemTISS` (ENVIO_LOTE_GUIAS, guias SP/SADT) e devolve um `Lote`: id, competência, data de envio, guias, itens (procedimento, valor) e os campos usados nas regras (`numeroCarteira`, `registroANS`, `indicacaoClinica`). Pronto quando: para lotes do gerador, `parse(serializarLoteXml(lote))` equivale ao lote original; XML malformado devolve `Result` de erro."
- spec "Validação pré-envio": validar lote XML TISS 4.03.00 e regras de contrato; "Reportar cada violação com localização no XML (guia, campo)".
- AGENTS.md: "XML: fast-xml-parser para ler"; domínio puro, sem I/O, `Result` com `_tag`.

**Intent**: transformar o XML enviado no `Lote` que `validarLote`/`conciliarLote` consomem.

**Scope**: packages/core/src/domain/lote-xml/{parse-lote.ts,parse-lote.test.ts}, packages/core/src/index.ts (export), packages/core/package.json + bun.lock (dependência fast-xml-parser). ~5 arquivos, ~140 linhas.

**Decisões (minhas; o XML não carrega tudo do `Lote`)**
- O XML não tem `clinicaId`/`operadoraId`/competência/id de item. O parser devolve `LoteXml` fiel ao XML (`numeroLote`, `registroANS` do destino, `codigoPrestador` da origem, `dataEnvio`, `competencia`, `guias`) e `paraLote(parsed, {clinicaId, operadoraId})` completa a identidade (a resolução registroANS → operadora é do chamador, T17c).
- `competencia` = AAAA-MM da `dataExecucao` do primeiro procedimento (o gerador usa dia 15 do mês); lote sem guias => erro.
- `id` do item = `<numeroGuia>-I<sequencialItem>`, igual ao formato do gerador.
- `valorFaturado` = `valorUnitario` × `quantidadeExecutada` em centavos inteiros (via string, sem float acumulado).
- `numeroLote` do XML é limitado a 12 caracteres; por isso a equivalência é módulo `id` do lote (`op-alfa-lote1` → `alfa-lote1`).
- `campos`: `numeroCarteira`, `registroANS` (da guia) e `indicacaoClinica` (só se presente).
- Erros: `xml_malformado`, `estrutura_invalida {detalhe}`, `valor_invalido {campo, valor}`.

**Assertions**
- A1: para todos os lotes de 3 seeds, `paraLote(parse(serializarLoteXml(l)), ids)` == `l` com `id = numeroLote`
- A2: idem para os lotes mutados do gerador de erros (campo `indicacaoClinica` ausente e data de envio atrasada) — o campo ausente continua ausente
- A3: XML malformado, raiz errada, lote sem guias e valor não numérico => `_tag:"erro"` com o tipo certo
- A4: `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: validar contra XSD, resolver registroANS → operadora, demonstrativo, endpoint HTTP (T17c), outros tipos de guia.
