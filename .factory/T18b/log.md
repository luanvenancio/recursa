- Triage GO (task criada na divisao da T18, estrategia aprovada). Contrato + teste vermelho (demonstrativo.test.ts); commit unico no fim.
- Renomeado upload.ts -> demonstrativo.ts (evitar confusao com Upload.tsx). Implementado Upload.tsx, App.tsx (shell com abas), demonstrativo.ts.
- Verificacao no navegador embutido (A2/A3): 4 exemplos mostram faixa e localizacao certas; seletores de arquivo e botao desabilitado; falha de API.
- Achados na verificacao, corrigidos com teste novo: (1) "Erro de schema" aparecia como "XML ilegivel" -> modelos.ts: so xml_malformado ou XSD valido+ilegivel e "ilegivel"; (2) API fora mostrava "resposta ilegivel" -> api.ts: 5xx sem JSON vira "rede".
- Review (1 rodada): A1 e A4 PASS. Aplicado: resposta atrasada descartada (contador de geracao) e inputs de arquivo recriados ao escolher exemplo; ambos reverificados no navegador.

| Assertion | Resultado |
|---|---|
| A1 | PASS |
| A2 (navegador) | PASS |
| A3 (navegador) | PASS |
| A4 | PASS |

Open doubts: erros do XSD apontam linha 1 (XML do gerador em uma linha) - a localizacao util e o elemento; botao desabilitado sem aria-describedby; abas desabilitadas sem aria-disabled; sem teste automatizado de componente (decisao aprovada) - regressao visual so por verificacao manual.
