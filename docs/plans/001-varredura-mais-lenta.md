# 001 — Deixar a varredura do lote mais lenta e uniforme

- **Status**: DONE
- **Commit**: 66762a8 (+ alterações não commitadas em `apps/web/src/varredura.ts`)
- **Severity**: HIGH
- **Category**: Easing & duration
- **Estimated scope**: 1 arquivo, ~6 linhas

## Problem

O efeito ao importar um lote (momento raro, um marco; fica fora do teto de 300ms de UI) passa
rápido demais. Dois motivos em `apps/web/src/varredura.ts`:

```ts
// apps/web/src/varredura.ts:15-17 — atual
const ANTECIPA = 260; // ms recolhendo antes da faixa partir
const DURACAO = 1100; // ms, o sweepMs padrão do glimm
const SAIDA = 220; // ms, o outroMs: a faixa some depois de atravessar
```

```ts
// apps/web/src/varredura.ts:26 — atual (easeInOutCubic)
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
```

easeInOutCubic tem velocidade de pico 3× a média no meio da travessia: a parte visível da
tabela é cruzada num piscar. A duração de 1100ms soma a isso.

## Target

```ts
const ANTECIPA = 360; // ms recolhendo antes da faixa partir
const DURACAO = 1800; // ms; mais lento que o padrão do glimm (1100), pedido do produto
const SAIDA = 400; // ms: a faixa some depois de atravessar
```

```ts
// easeInOutSine: pico de velocidade ~1,57× a média (contra 3× da cúbica), cruza por igual.
const ease = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
```

E a soltura da tabela (o `el.animate` dentro de `recolhe.onfinish`) passa de
`duration: 620` para `duration: 900`, mantendo o easing `cubic-bezier(0.2, 0.8, 0.2, 1)`.

## Repo conventions to follow

- O arquivo explica cada constante num comentário curto em português; mantenha o padrão.
- Comentários e nomes em português, sem acentos em identificadores.

## Steps

1. Em `apps/web/src/varredura.ts`, troque as três constantes `ANTECIPA`, `DURACAO`, `SAIDA` pelos
   valores do Target, com os comentários do Target.
2. Troque a linha do `ease` (e o comentário acima dela) pelo easeInOutSine do Target.
3. No `recolhe.onfinish`, troque `{ duration: 620, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }`
   por `{ duration: 900, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }`.
4. Atualize o comentário do topo do arquivo se ele citar 1100ms.

## Boundaries

- Não mexa em `LARGURA`, `CURVA`, `EMPURRAO`, `VALE`, `DESFOQUE`, `ONDA` (são do plano 003).
- Não mexa em `apps/web/src/index.css` nem em `telas.tsx`.
- Sem dependências novas. Se o código não bater com os trechos acima, PARE e reporte.

## Verification

- **Mechanical**: na raiz, `bun run check` termina com 0 falhas.
- **Feel check** (painel do navegador VISÍVEL — oculto, ele limita a ~2 quadros/s):
  - Em localhost:5174, "Reiniciar demo" → "Importar lote" → "Arquivos de exemplo" → lote da
    Operadora Alfa → solte os dois arquivos → "Conferir e importar".
  - A tabela recolhe por um instante perceptível antes de a faixa partir.
  - A faixa atravessa a parte visível em velocidade quase constante; não "dispara" no meio.
  - No DevTools (Animations), a 10% de velocidade: a soltura passa levemente do ponto e assenta.
- **Done when**: as quatro alterações estão no arquivo e o check passa.
