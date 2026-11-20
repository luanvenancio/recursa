# Tasks — LLM real (Gemini), cache e provas

Escrito em 20/11/2026. Complementa `docs/tasks/mvp.tasks.md` (substitui T14).
A chave do Gemini só chega perto do prazo; por isso **tudo funciona e é testado
sem chave**, e o dia da chave se resume a rodar dois scripts e commitar o cache.

## Decisões

- **O LLM só redige a justificativa** (segmentos de texto e referências a fatos).
  Carta, XML do recurso e afirmações saem do domínio (`montarXmlRecurso`,
  `afirmacoesDasFontes`), iguais ao adapter fake. O contrato do `LlmPort` não muda.
- **API:** `generateContent` (REST, `v1beta/models/{modelo}:generateContent`), header
  `x-goog-api-key`, `generationConfig.responseMimeType = "application/json"` e
  `responseJsonSchema`. A doc chama a API de "legacy", mas "fully supported"; a
  `interactions` nova não documenta o corpo da resposta, então ficou de fora.
  Sem SDK: `fetch` direto, uma dependência a menos para versionar.
- **Schema achatado para o modelo:** `{segmentos: [{tipo: "texto"|"ref", texto, fonteId}]}`
  (sem união discriminada, sem `minLength`, que o Gemini ignora). O adapter converte para
  `Segmento` e o domínio valida (`validarJustificativa`: fonte existe, texto da referência
  sai do fato, até 500 caracteres, um parágrafo, ao menos uma fonte).
- **Modelo padrão:** `gemini-3.5-flash-lite` (estável, recomendado pela doc para projeto
  novo). Trocável por `GEMINI_MODELO`. `temperature` não é enviada (ignorada a partir do
  3.6). `thinkingConfig` só se `GEMINI_THINKING` for definido (dá erro em modelo sem thinking).
- **Cadeia do adapter na API:** `comReserva(comCache(gemini, arquivo), fake)`.
  - Com `GEMINI_API_KEY`: chama o Gemini quando não há cache; grava o resultado.
  - Sem chave (demo pública): só lê o cache commitado; o que faltar cai no template.
  - Qualquer falha (rede, timeout, saída inválida duas vezes) cai no template. A demo nunca quebra.
- **Ciclo de correção:** uma segunda tentativa com o erro do validador no prompt; depois, erro.
- **Cache:** chave = SHA-256 de `{versaoPrompt, modelo, glosa, fatos}`. Prompt mudou →
  versão muda → cache antigo deixa de valer. Arquivo `apps/api/llm-cache.json`, commitado.
  O prefixo do prompt (instruções + regras) é fixo e vem antes dos fatos, para aproveitar o
  cache implícito do Gemini.

## Tasks

### L01 — Saída do LLM montada pelo domínio  ✅
- **Objetivo:** extrair do fake a montagem de carta/XML/afirmações a partir da
  justificativa (`montarSaidaRecurso`), para o adapter real reaproveitar.
- **Pronto quando:** fake e Gemini usam a mesma função; testes do fake intactos.
- **Prova:** `bun test packages/core/src/adapters`.

### L02 — Prompt e schema do Gemini  ✅
- **Objetivo:** `montarPedidoGemini(glosa, fatos, erroAnterior?)` puro, com
  `VERSAO_PROMPT`; schema JSON achatado; conversor para `Segmento`.
- **Pronto quando:** o pedido traz instruções fixas antes dos fatos; a resposta achatada
  vira `Segmento[]`; `fonteId` vazio em referência é recusado.
- **Prova:** `bun test packages/core/src/adapters/real/llm`.

### L03 — Adapter Gemini com correção  ✅
- **Objetivo:** `criarLlmGemini({ transporte })` chama o transporte, valida com o domínio,
  tenta corrigir uma vez e lança erro se falhar de novo.
- **Pronto quando:** testes com transporte falso cobrem: sucesso, fonte inventada corrigida
  na segunda tentativa, duas falhas → erro, JSON quebrado, bloqueio de segurança.
- **Prova:** `bun test packages/core/src/adapters/real/llm`.

### L04 — Transporte HTTP  ✅
- **Objetivo:** `criarTransporteGeminiHttp({ apiKey, modelo, timeoutMs, fetch })`.
- **Pronto quando:** testes com `fetch` falso verificam URL, header, corpo e leitura de
  `candidates[0].content.parts[].text`; HTTP 4xx/5xx, `promptFeedback.blockReason`,
  `finishReason` diferente de `STOP` e timeout viram erro com mensagem clara.
- **Prova:** idem. **Nenhum teste chama a rede.**

### L05 — Cache e reserva  ✅
- **Objetivo:** `comCache(llm, armazem, { versao, modelo, somenteLeitura })` e
  `comReserva(principal, reserva, aoFalhar)`; armazém em arquivo na API.
- **Pronto quando:** mesma entrada não chama o LLM duas vezes; somente leitura nunca chama;
  falha do principal devolve a reserva e registra o motivo.
- **Prova:** `bun test packages/core/src/adapters/real/llm apps/api`.

### L06 — Wiring por variável de ambiente  ✅
- **Objetivo:** `criarLlm(env)` na API (`apps/api/src/llm.ts`) escolhe a cadeia.
- **Variáveis** (todas opcionais, num `.env` na raiz, que o Bun lê sozinho):
  `GEMINI_API_KEY` (só local, nunca no deploy público), `GEMINI_MODELO`
  (padrão `gemini-3.5-flash-lite`), `GEMINI_THINKING` (`MINIMAL`…`HIGH`, só em modelo
  com thinking), `GEMINI_TIMEOUT_MS` (padrão 20000), `LLM_PROVEDOR=template` (força o template).
- **Pronto quando:** sem variáveis, o comportamento é o de hoje (template + cache vazio);
  `GET /health` informa o modo do LLM (`template`, `cache`, `gemini`).
- **Prova:** `bun test apps/api`.

### L07 — Testes de propriedade (fast-check)  ✅
- **Objetivo:** invariantes do dinheiro e da citação verificados em milhares de casos.
- **Propriedades:** referência a fonte inexistente é sempre recusada; validação aceita tudo
  que o template gera; taxa = `valorPago × taxa`; conciliação classifica todo item em uma
  das 4 categorias.
- **Prova:** `bun test --grep propriedade`.

### L08 — Scripts de pré-geração e avaliação  ✅
- **Objetivo:** `bun run llm:pregerar` gera o recurso de todas as glosas da demo e grava
  o cache; `bun run llm:avaliar` mede schema válido, fontes válidas, tamanho e números sem fonte,
  e quantas vezes foi preciso corrigir ou cair no template.
- **Pronto quando:** os dois rodam com o template (sem chave) e produzem relatório.
- **Prova:** `LLM_PROVEDOR=template bun run llm:avaliar`.

### L09 — O dia da chave  ⏳ (depende de você)
1. `.env` com `GEMINI_API_KEY=...` (e `GEMINI_MODELO` se quiser outro).
2. `bun run llm:avaliar` em 5 glosas (`--limite 5`): olhar textos e métricas.
3. Ajustar o prompt se precisar (sobe `VERSAO_PROMPT`).
4. `bun run llm:pregerar`; conferir `apps/api/llm-cache.json`; `bun run check`; commit.
5. Deploy **sem** a chave: a demo pública lê o cache e nunca gasta cota.
- **Prova:** `GET /api/health` mostra `llm: "cache"`; abrir 3 glosas na demo e ver texto do Gemini.
- **Plano B:** se a chave não vier até 28/11, a demo segue no template; o vídeo mostra o
  caminho real só se ele tiver rodado localmente.

### L10 — [CORTE] Edição por IA (ações rápidas)
- **Objetivo:** `POST /recursos/:id/reescrever {acao}` com ações fixas ("mais formal",
  "encurtar", "dar ênfase ao prazo") e texto livre curto; mesma validação; tela mostra
  a diferença e a faturista aceita ou desfaz.
- **Riscos:** única chamada ao vivo no link público: limite por visitante e sem chave em
  produção → botão some quando o modo não é `gemini`.
- **Momento do vídeo:** pedir uma afirmação sem fonte e ver a recusa.

### L11 — [CORTE] Recusa visível na tela
- **Objetivo:** quando o recurso caiu no template por saída inválida, a gaveta mostra
  "o texto da IA foi recusado: citava fonte inexistente X" (prova do bloqueio para o júri).

## Fora daqui

- Prova formal (Lean): custo de semanas, retorno quase nulo na nota. Testes de propriedade
  cobrem as mesmas invariantes de forma barata.
- SDK `@google/genai`, streaming, `interactions` API: só se o `fetch` direto der problema.
