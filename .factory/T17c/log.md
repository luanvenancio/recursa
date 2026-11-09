- Triage GO (T17 dividida). Contrato + teste vermelho confirmado; commit unico no fim. xmllint-wasm adicionado em apps/api.
- Implementado receberLote (application), validador-xsd (apps/api), POST /lotes com limite de 2 MB; onError repassa HTTPException (413).
- Review rodada 1: FAIL (defeito real: lote salvo quando a conciliacao falha; reenvio sobrescrevia; linhas extras do demonstrativo silenciosas). Rodada 2 (fix: valida sem persistir, concilia com dominio puro e so entao grava; 409 lote_ja_existe; demonstrativoSemCorrespondencia): PASS, 3 defeitos reproduzidos e confirmados como corrigidos.

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS (rodada 2) |

Open doubts: buscar+salvar nao atomico (comentado no codigo); falha de glosas.salvar apos lotes.salvar deixa lote salvo; conciliarLote duplicado em parte por receberLote (usado so no seed do wiring); duplicacao de ~25 linhas do loader de XSD com scripts/spike-xsd.ts; teste usa replace(/^op-/) para o id persistido (fragil).
