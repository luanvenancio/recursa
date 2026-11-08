- T01 triage: NO-GO, XSD ausente do repo; perguntas em questions.md
- T01: XSD 04.03.00 baixado (PadroTISSComunicao_202511.zip, 102554 B) e copiado p/ fixtures/xsd/tiss-4.03.00; aguarda decisoes restantes
- Scouts pulados (repo pequeno, mapeado direto).
- Contrato escrito; testes vermelhos confirmados (modulo ./spike-xsd inexistente). Desvio: commit "contract + failing tests" nao feito porque o hook pre-commit (bun run check) rejeita testes vermelhos; sem --no-verify, commit unico no fim.
- xmllint-wasm movido de apps/api para a raiz (scripts/ na raiz nao resolvia o pacote).
- Implementado scripts/spike-xsd.ts; bun run check verde; script imprime PASS/PASS, exit 0.
- Review independente (1 rodada): A1 PASS, A2 PASS, A3 PASS; sem bugs nem scope creep.

| Assertion | Resultado |
|---|---|
| A1 | PASS |
| A2 | PASS |
| A3 | PASS |

Open doubts: lista de XSDs hard-coded (aceitavel no spike).
