# Contrato T11a

**Task**: T11a: Gerador sintético — seed, contratos, lotes/guias (objetos Lote), demonstrativo e gabarito de conciliação

**Spec references (docs/data/synthetic.md, spec critério 3 e 8)**
- "funções puras que recebem uma seed numérica e devolvem: contratos (2-3), lotes ... guias faturadas ... demonstrativo ... para cada guia faturada, decide sinteticamente: pago integral, pago parcial com glosa (motivo ANS), glosado integral (motivo ANS), ou omitido. A distribuição de motivos é parametrizável por operadora ... Rótulo esperado."
- "Mesma seed → mesmo lote, mesmo demonstrativo, mesmos erros injetados, mesmo gabarito."
- Regras inegociáveis: nenhum dado pessoal; carteirinhas `SINT-`; operadoras fictícias com registro ANS prefixo `9999`; clínica fictícia marcada SINTÉTICO.
- Escopo: 1 clínica, 2-3 operadoras com contrato próprio, múltiplos lotes por operadora, ~20-40 guias por lote.
- Critério 3: pelo menos 1 glosa por operadora.
- Task: prova `bun test packages/core/src/synthetic`.

**Intent**: `gerarDados(seed, opcoes?)` puro e determinístico, com gabarito independente do conciliador.

**Scope**: synthetic/{rng.ts,gerador.ts,gerador.test.ts}. Máx 3 arquivos, ~220 linhas.

**Decisões (minhas)**
- RNG mulberry32; gabarito construído junto com o dado (não chama `conciliar`).
- Lotes de competências 2026-08/09/10, `dataEnvio` dentro do prazo (lotes válidos por padrão; erros ficam na T11c).
- Cada guia: campos `numeroCarteira` (`SINT-#####`) e `registroANS`; 1-3 itens com procedimentos distintos.
- Distribuição pago/parcial/glosado/omitido e motivos ANS por operadora (parametrizável via `opcoes.distribuicoes`); pelo menos 1 glosa por operadora garantida.
- Sem XML (T11b) e sem erros injetados (T11c).

**Assertions**
- A1: mesma seed => mesmos dados (deepEqual); seeds diferentes => dados diferentes
- A2: 3 operadoras fictícias (registro `9999…`, nome com SINTÉTICO), 1 contrato por operadora, clínica SINTÉTICO, ≥2 lotes por operadora, 20-40 guias por lote, carteiras `SINT-`
- A3: demonstrativo cobre as 4 categorias no conjunto e há ≥1 glosa por operadora
- A4: o gabarito coincide com `conciliar` do domínio para todos os lotes (100%)
- A5: lotes gerados não violam `validarContrato` (válidos por padrão)
- A6: `bun run check` verde
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: XML TISS, erros injetados, métricas de precisão/recall, repositório seed.
