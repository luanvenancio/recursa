- Triage GO (T11 dividida). Contrato + teste vermelho confirmado; commit unico no fim.
- Para violar campo obrigatorio sem quebrar o XSD: indicacaoClinica (opcional no XSD) agora existe em todas as guias e em camposObrigatorios; XML emite so se presente (gerador.ts e xml-tiss.ts alterados, testes T11a/b seguem verdes).
- Review (1 rodada): A1-A5 PASS; seeds 0..30 cobrem todas as mutacoes; sem aliasing. Adicionei teste de ocorrencia das 5 mutacoes.

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS |

Open doubts: teste XSD usa so seeds 42 e 7 (lento); `fixos` ignora classes forcadas se um seed gerar <4 lotes (inalcancavel hoje); ~264 linhas, pouco acima do orcamento; erros XSD reportam linha 1 (XML em uma linha so), entao a "localizacao" util e o elemento citado na mensagem.
