# 002 — Alargar a faixa e a crista da varredura, na mesma proporção

- **Status**: DONE
- **Commit**: 66762a8 (+ alterações não commitadas em `varredura.ts` e `index.css`)
- **Severity**: HIGH
- **Category**: Physicality & origin
- **Estimated scope**: 2 arquivos, ~8 linhas

## Problem

A faixa visível tem 220px de altura, mas a crista que distorce as células tem meia-largura de
44px: a distorção pega ~2 linhas de tabela (37px cada) e a faixa parece uma linha fina.

```ts
// apps/web/src/varredura.ts:18-19 — atual
const LARGURA = 44; // px, meia-largura da crista
const CURVA = 56; // px que as pontas da crista ficam atrás do meio
```

```css
/* apps/web/src/index.css:408 — atual, dentro de .lote-faixa */
height: 220px;
```

## Target

```ts
const LARGURA = 110; // px, meia-largura da crista (~3 linhas de cada lado)
const CURVA = 80; // px que as pontas da crista ficam atrás do meio
```

```css
/* .lote-faixa */
height: max(360px, 45dvh);
```

O posicionamento já centraliza a faixa na crista com `frente - band.offsetHeight * 0.6`; não
mude essa fórmula aqui (o plano 004 guarda a altura em cache).

## Repo conventions to follow

- Constantes com comentário curto em português, como as atuais em `varredura.ts:15-24`.

## Steps

1. Em `apps/web/src/varredura.ts`, troque `LARGURA` e `CURVA` pelos valores do Target.
2. Em `apps/web/src/index.css`, no bloco `.lote-faixa`, troque `height: 220px;` por
   `height: max(360px, 45dvh);`.

## Boundaries

- Não mexa em durações nem no `ease` (plano 001), nem nas cores/máscara (plano 003).
- Sem dependências novas. Se os trechos não baterem, PARE e reporte.

## Verification

- **Mechanical**: `bun run check` na raiz, 0 falhas.
- **Feel check** (painel do navegador visível; mesmo roteiro de importação do plano 001):
  - A faixa ocupa uma boa parte da altura visível, não uma linha.
  - Várias linhas (~5–6) ondulam ao mesmo tempo sob a faixa, não 2.
  - As pontas da faixa ficam visivelmente atrás do meio (crista curva).
- **Done when**: os dois valores mudaram e o check passa.
