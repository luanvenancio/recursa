# 003 — Misturar a faixa com a tabela (sem recorte, com rastro)

- **Status**: DONE
- **Commit**: 66762a8 (+ alterações não commitadas em `index.css` e `telas.tsx`)
- **Severity**: HIGH
- **Category**: Cohesion & tokens (integração visual do efeito)
- **Estimated scope**: 2 arquivos, ~40 linhas de CSS, 1 linha de TSX

## Problem

A faixa parece uma mancha colada na tabela, sem tingir o resto:

1. O contêiner recorta a faixa:
   ```tsx
   // apps/web/src/telas.tsx:414 — atual
   className={cn("relative", chegando && "fila-chegando overflow-hidden rounded-lg")}
   ```
2. A elipse é estreita e as cores ficam a 50%, em `multiply`, sem rastro atrás:
   ```css
   /* apps/web/src/index.css:405-437 — atual, trechos de .lote-faixa */
   right: -10%;
   left: -10%;
   mix-blend-mode: multiply;
   background: linear-gradient(90deg, oklch(0.83 0.12 215 / 0.55), oklch(0.62 0.17 280 / 0.5) 35%, …);
   mask-image: radial-gradient(ellipse 62% 42% at 50% 62%, black 0%, rgb(0 0 0 / 0.55) 38%, rgb(0 0 0 / 0.12) 68%, transparent 100%);
   filter: blur(18px);
   ```
O glimm (referência) deixa um rastro fraco atrás da crista (~10% de intensidade, que some ao
longo de ~65% do trajeto) e a faixa ocupa a largura inteira.

## Target

1. `telas.tsx:414` sem recorte:
   ```tsx
   className={cn("relative", chegando && "fila-chegando")}
   ```
2. `.lote-faixa` inteira substituída por:
   ```css
   .lote-faixa {
     position: absolute;
     top: 0;
     right: -15%;
     left: -15%;
     z-index: 10;
     height: max(360px, 45dvh);
     opacity: 0;
     pointer-events: none;
     mix-blend-mode: multiply;
     background: linear-gradient(
       90deg,
       oklch(0.86 0.1 215 / 0.45),
       oklch(0.7 0.14 280 / 0.4) 35%,
       oklch(0.74 0.16 320 / 0.4) 60%,
       oklch(0.7 0.14 280 / 0.4) 80%,
       oklch(0.86 0.1 215 / 0.45)
     );
     /* Crista curva e larga, com rastro fraco acima (o lado já varrido). */
     mask-image:
       radial-gradient(ellipse 90% 40% at 50% 64%, black 0%, rgb(0 0 0 / 0.6) 40%, transparent 100%),
       linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 0.1) 25%, rgb(0 0 0 / 0.1) 55%, transparent 70%);
     -webkit-mask-image:
       radial-gradient(ellipse 90% 40% at 50% 64%, black 0%, rgb(0 0 0 / 0.6) 40%, transparent 100%),
       linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 0.1) 25%, rgb(0 0 0 / 0.1) 55%, transparent 70%);
     mask-composite: add;
     -webkit-mask-composite: source-over;
     filter: blur(24px);
   }
   ```
   (A altura é a mesma do plano 002; se o 002 já foi aplicado, ela já estará assim.)

## Repo conventions to follow

- Cores em `oklch(...)`, como em `apps/web/src/index.css` no restante do arquivo.
- O comentário acima de `.lote-faixa` explica o efeito; mantenha-o, ajustando se citar
  "elipse 62%".

## Steps

1. Em `apps/web/src/telas.tsx`, na linha com `"fila-chegando overflow-hidden rounded-lg"`, troque
   por `"fila-chegando"` (Target 1).
2. Em `apps/web/src/index.css`, substitua o bloco `.lote-faixa { … }` inteiro pelo Target 2.
3. Não altere as regras `.fila-chegando tr[data-novo]:not([data-revelado])` nem o
   `@media (prefers-reduced-motion: reduce)`.

## Boundaries

- Só `.lote-faixa` e aquela linha de `telas.tsx`. Sem dependências novas.
- Se o bloco atual não bater com o Problem, PARE e reporte.

## Verification

- **Mechanical**: `bun run check` na raiz, 0 falhas.
- **Feel check** (painel do navegador visível; roteiro de importação do plano 001):
  - A cor tinge as linhas por baixo (o texto continua legível através dela), não pinta por cima.
  - A faixa vai de borda a borda da tabela, sem corte reto nas laterais.
  - Atrás da crista, um véu leve permanece e some aos poucos.
  - Nada aparece fora da área da tabela de forma estranha (topo e barra de filtros intactos).
- **Done when**: os dois trechos mudaram e o check passa.
