# 005 — Toast "Recurso enviado" no Sonner, com o check entrando depois do cartão

- **Status**: DONE
- **Commit**: 8d4954b (+ alterações não commitadas da revisão enxuta)
- **Severity**: HIGH
- **Category**: Interruptibility · Cohesion & tokens (coreografia) · Physicality
- **Estimated scope**: 4 arquivos (`apps/web/package.json`, `apps/web/src/telas.tsx`,
  `apps/web/src/aviso-enviado.tsx`, `apps/web/src/index.css`), ~80 linhas

## Problem

1. **Toast caseiro, sem pilha.** `AvisoEnviado` (`apps/web/src/aviso-enviado.tsx`)
   guarda um aviso só num store do módulo; um segundo envio troca a `key` e o primeiro some sem
   sair. Timer, pausa no hover e saída foram feitos à mão. A posição muda de `bottom-[76px]`
   (revisão) para `bottom-5` (fila) no meio da vida do toast: ao enviar a última glosa a tela
   volta para a fila e o toast **pula 56px** sem transição.
2. **A "dança" do logo, do check e do texto está desencontrada.** Tudo começa no mesmo quadro:
   o cartão entra com `.entra-suave` (opacity + translate 4px, 200ms), e o check do canto usa as
   keyframes do selo de 32px:

   ```css
   /* apps/web/src/index.css — current */
   .aprova-selo { animation: aprova-selo 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both; }
   .aprova-selo::after { /* onda */ animation: aprova-onda 700ms 120ms var(--ease-out-forte) both; }
   .aprova-traco { animation: aprova-traco 260ms 160ms var(--ease-out-forte) forwards; }
   @keyframes aprova-onda { to { box-shadow: 0 0 0 10px transparent; } }
   ```

   Num distintivo de 16px a onda de 10px vaza por cima do logo e do texto, e o check quica
   enquanto o cartão ainda está chegando: dois movimentos competindo, nenhum termina antes do
   outro começar. O logo (o assunto) não tem papel; o check (a notícia) chega junto com tudo.

## Target

- **Sonner** cuida de entrada, saída, pilha, pausa no hover e no foco, e pausa com a aba
  escondida. Entrada/saída do Sonner (400ms `ease`) é a exceção documentada para toasts.
- O `<Toaster>` mora no `Shell` (vale para todas as páginas do app) com **posição fixa**:
  `position="bottom-right"`, `offset={{ bottom: 76, right: 20 }}` em todas as rotas (acima do
  rodapé da revisão; o toast não pula ao trocar de página), `gap={8}`, `visibleToasts={3}`,
  (o Sonner 2 já pausa com a aba escondida; não há prop).
- `toast.custom` com `duration: 6000` e `id` = `itemId` (o mesmo envio não duplica).
- **Coreografia** (uma entrada por contêiner): cartão, logo e texto entram juntos, levados pelo
  Sonner; o logo não tem movimento próprio. O check entra **depois** que o cartão assentou:

  ```css
  /* target — apps/web/src/index.css */
  .toast-selo {
    animation: toast-selo 320ms 240ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  .toast-traco {
    stroke-dasharray: 22;
    stroke-dashoffset: 22;
    animation: aprova-traco 200ms 420ms var(--ease-out-forte) forwards;
  }
  @keyframes toast-selo {
    from { scale: 0.4; opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .toast-selo { animation: none; }
    .toast-traco { animation: none; stroke-dashoffset: 0; }
  }
  ```

  Sem onda no distintivo. Sequência: 0–400ms cartão; 240–560ms o distintivo cresce com leve
  mola a partir do canto do logo (`transform-origin` no canto: `origin-top-left` do distintivo,
  que fica em `-right-1 -bottom-1`, cresce para fora do logo); 420–620ms o traço do check se
  desenha.
- X para fechar chama `toast.dismiss(id)` (a saída é do Sonner).

## Repo conventions to follow

- Curva forte já existe: `--ease-out-forte: cubic-bezier(0.23, 1, 0.32, 1)` em
  `apps/web/src/index.css`; a mola do selo, `cubic-bezier(0.34, 1.56, 0.64, 1)`, também.
- Exemplar de reduced-motion: o bloco `@media (prefers-reduced-motion: reduce)` logo após
  `@keyframes aprova-traco` em `apps/web/src/index.css`.
- Instalar com `bun add sonner` dentro de `apps/web` (nunca npm).

## Steps

1. `cd apps/web && bun add sonner`.
2. `aviso-enviado.tsx`: apagar o store (`avisoAtual`, `ouvintes`, `assinar`,
   `AvisoEnviadoGlobal`) e os timers de `AvisoEnviado`. `avisarEnviado(e)` vira
   `toast.custom((id) => <AvisoEnviado id={id} enviado={e} />, { id: e.itemId, duration: 6000 })`.
   `AvisoEnviado` recebe `id`, desenha o cartão (`w-[356px]`, sem `entra-suave`, sem `fixed`) e
   o X chama `toast.dismiss(id)`. Distintivo: classe `toast-selo origin-top-left`; traço:
   `toast-traco`.
3. `telas.tsx`: trocar `<AvisoEnviadoGlobal sobreRodape={naRevisao} />` por
   `<Toaster position="bottom-right" offset={{ bottom: 76, right: 20 }} gap={8} visibleToasts={3} />`.
4. `index.css`: acrescentar o CSS do Target depois do bloco de reduced-motion do selo.

## Boundaries

- Do NOT mudar o selo de "Pronto para enviar" (`.aprova-*`).
- Do NOT mudar o texto do toast nem o que dispara o aviso (`apps/web/src/lab/versoes/PaginaRevisao.tsx`).
- Única dependência nova: `sonner`.

## Verification

- **Mechanical**: `bun run --cwd apps/web typecheck` sem erros; `bunx biome check` nos arquivos
  tocados sem erros; `bun test apps/web` verde.
- **Feel check**:
  - Enviar uma glosa: o cartão sobe inteiro (logo e texto juntos); só depois que ele assenta o
    distintivo verde cresce do canto do logo e o check se desenha. Nada vaza por cima do texto.
  - Enviar a última glosa da lista: a tela volta para a fila e o toast **não pula**.
  - Enviar duas glosas seguidas: os toasts empilham; o primeiro não some de repente.
  - Mouse em cima: o tempo para; ao sair, volta a contar. X fecha com a saída do Sonner.
  - DevTools → Animations a 10%: o distintivo começa depois de ~240ms, não no quadro 0.
  - Rendering → `prefers-reduced-motion: reduce`: o distintivo e o check aparecem prontos, sem
    crescer nem desenhar.
- **Done when**: todos os itens acima conferidos.
