- Triage GO (task criada na divisao da T18, com a estrategia de teste aprovada). Contrato + testes vermelhos (modulos inexistentes); commit unico no fim.
- Implementado apps/web/src/{api,modelos}.ts, proxy no vite.config.ts e verificacao de saude no App.tsx.
- A6 manual: dev:api + dev:web, navegador embutido mostrou "API: ok" pelo proxy; os 4 exemplos de /demo/lotes via /api deram 201, erro de XSD, prazo e campo. Servidores parados.
- Review (1 rodada): A1-A5 PASS. Aplicado: so 422 conta como rejeicao de lote, base com barra final normalizada, tipo da fonte restrito ao enum, guarda de desmontagem no useEffect.

| Assertion | Resultado |
|---|---|
| A1-A5 | PASS |
| A6 (manual) | PASS |

Open doubts: erros de XSD do gerador apontam sempre linha 1 (XML numa linha so) - a UI deve destacar o elemento; tipos espelhados a mao podem divergir do core (sem geracao automatica); `/// <reference types="bun" />` traz tipos do bun para todo o programa web.
