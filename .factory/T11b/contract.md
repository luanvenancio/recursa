# Contrato T11b

**Task**: T11b: Gerador sintético — serializar Lote para XML TISS 4.03.00 válido no XSD (guia SP/SADT)

**Spec references**
- docs/data/synthetic.md: "Lotes XML TISS 4.03.00 — guias faturadas, válidas contra o XSD por padrão, com valores e procedimentos sintéticos plausíveis."
- Task T11b: "serializar um Lote gerado para XML TISS 4.03.00 (apenas guia SP/SADT em loteGuias) que valide contra o XSD oficial. Pronto quando: lotes gerados por várias seeds passam na validação XSD (xmllint-wasm, só em testes/scripts)."
- spec: Validar lote XML TISS 4.03.00 contra o XSD oficial da ANS.

**Intent**: `serializarLoteXml(dados, lote)` pura devolve string XML válida no XSD.

**Scope**: packages/core/src/synthetic/xml-tiss.ts, scripts/gerador-xml.test.ts. Máx 2 arquivos novos, ~100 linhas de código.

**Decisões (minhas)**
- Mensagem ENVIO_LOTE_GUIAS, prestadorParaOperadora/loteGuias/guiaSP-SADT; campos sem dado no Lote usam constantes sintéticas (CNES 0000000, conselho 06 número 0000001 UF 35 CBOS 225125, tabela 22, tipoAtendimento 04, etc.).
- XSD 4.03.00 não tem nome de beneficiário/contratado (retirados na 4.00.00): nenhum dado pessoal no XML.
- Hash do epílogo é sintético (FNV, 32 hex), não MD5.
- Valida no XSD só em `scripts/` (xmllint-wasm é devDependency da raiz); core não importa xmllint.
- Operadora desconhecida lança Error (erro de programação do gerador).

**Assertions**
- A1: lotes das seeds 1, 42, 2026 (todas as operadoras/lotes) passam no XSD (valid=true, 0 erros)
- A2: serialização determinística e reflete o lote (nº de guias, registro ANS, valores, Padrao 4.03.00)
- A3: operadora desconhecida lança erro
- A4: `bun run check` verde
Teste novo falha hoje (módulo inexistente).

**Non-goals**: erros injetados (T11c), outros tipos de guia, MD5 real, assinatura digital.
