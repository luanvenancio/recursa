# 004 — Tirar o recálculo de layout e o desfoque por célula do quadro a quadro

- **Status**: DONE
- **Commit**: 66762a8 (+ alterações não commitadas em `varredura.ts`)
- **Severity**: MEDIUM
- **Category**: Performance
- **Estimated scope**: 1 arquivo, ~15 linhas

## Problem

O laço `requestAnimationFrame` em `apps/web/src/varredura.ts` faz, a cada quadro:

```ts
// apps/web/src/varredura.ts:89 — atual: lê layout todo quadro (força reflow)
band.style.translate = `0 ${frente - band.offsetHeight * 0.6}px`;
```

```ts
// apps/web/src/varredura.ts:105 — atual: filter em cada célula
cel.el.style.filter = desfoque < 0.3 ? "" : `blur(${desfoque.toFixed(1)}px)`;
```

Medido: até 64 células com `filter: blur()` ao mesmo tempo. Com a faixa mais larga (plano 002)
serão mais. `filter` por célula custa uma camada de pintura cada; pode travar justo na demo.

## Target

- Altura da faixa lida uma vez, antes do laço:
  ```ts
  const alturaFaixa = band.offsetHeight;
  // no passo:
  band.style.translate = `0 ${frente - alturaFaixa * 0.6}px`;
  ```
- Desfoque por LINHA (no `tr`), deslocamento continua por CÉLULA (`translate` é barato):
  - por linha, calcule o desfoque com o `u` da célula central da linha
    (`linha[Math.floor(linha.length / 2)]`) e aplique em `tr.style.filter`;
  - remova `cel.el.style.filter = …` das células;
  - em `limpar()`, zere também `tr.style.filter` de cada linha visível.

## Repo conventions to follow

- Mesmo estilo do arquivo: nomes em português, comentário curto explicando o porquê.

## Steps

1. Depois de `const fim = …`, adicione `const alturaFaixa = band.offsetHeight;` e use-a na linha
   do `band.style.translate`.
2. Dentro de `celulas.forEach((linha, i) => { … })`: antes do `for (const cel of linha)`, pegue
   `const meio = linha[Math.floor(linha.length / 2)];`, calcule
   `const um = meio ? (meio.y - (frente - meio.lag)) / LARGURA : 99;` e
   `const desfoqueLinha = DESFOQUE * anel * Math.exp(-(((um * 0.5 + 0.2) / 0.9) ** 2));`, e
   aplique `if (tr) tr.style.filter = desfoqueLinha < 0.3 ? "" : \`blur(${desfoqueLinha.toFixed(1)}px)\`;`.
3. No laço das células, apague a variável `desfoque` e a linha `cel.el.style.filter = …`.
4. Em `limpar()`, além das células, faça `for (const tr of visiveis) tr.style.filter = "";`.

## Boundaries

- Não mude constantes de tempo/tamanho (planos 001 e 002). Sem dependências novas.
- Se o código não bater com os trechos acima, PARE e reporte.

## Verification

- **Mechanical**: `bun run check` na raiz, 0 falhas.
- **Performance**: DevTools → Performance, grave a importação (painel visível); sem quadros longos
  (>50ms) durante a varredura e sem "Forced reflow" atribuído a `varredura.ts`.
- **Feel check**: o desfoque ainda acompanha a crista linha a linha; a ondulação por coluna
  (linha "entortando") continua visível.
- **Done when**: nenhuma leitura de `offsetHeight` no laço, nenhum `filter` em `td`, check verde.
