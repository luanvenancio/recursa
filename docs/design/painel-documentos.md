# Painel de documentos — regras de apresentação

Rascunho. Vale para o painel lateral da revisão (`apps/web/src/lab/documento/LabDocumento.tsx`)
e para qualquer tela que mostre de onde vem um fato do recurso. Cada regra tem um porquê; se uma
tela precisar quebrar uma, a regra muda aqui primeiro.

## 1. O que vem primeiro

A faturista abre o painel para responder "a operadora tem razão?". A ordem de leitura é:

1. **Valor glosado** — o maior número da tela do documento onde ele aparece.
2. **Código e motivo da glosa** — código em chip, motivo em palavras logo abaixo.
3. **O que falta** — campo não preenchido, prazo vencido. Contado no cabeçalho do documento
   ("2 pendências no recurso"); o aviso de prazo vem antes dos dados; o campo vazio fica na
   célula dele no formulário, para ser reconhecido.
4. O resto (identificação, procedimento) como contexto.

Porquê: são as três coisas que decidem se vale recorrer; o resto confirma que é a guia certa.

## 2. Todo documento tem a mesma forma: o impresso

Cada documento é uma folha só (`rounded-lg border bg-background`) que imita o papel, limpo:
cabeçalho do impresso (título 15px `font-semibold`, linha de contexto 12px, Nº à direita quando
houver) e, abaixo, seções com título 12px `font-medium` na cor do texto, sobre um filete — sem fundo cinza,
porque cinza no painel é só o realce de citação (§7). Os dados
ficam em células separadas por filetes de 1px (`divide-x`/`border-b`), rótulo 12px em cima e
valor 13px `font-medium` embaixo, como as caixas do formulário.

| Documento | Seções | Regra |
|---|---|---|
| Guia SP/SADT | Aviso de prazo (primeiro, se fora), Dados da guia (lote, competência, envio), Beneficiário, Procedimento realizado (TUSS, valor) | Sem as caixas numeradas do padrão TISS; Nº da guia no cabeçalho. |
| Demonstrativo | Tabela da linha (Procedimento, Apresentado, Pago, Glosado) e, abaixo, código e motivo da glosa | Glosado é a última coluna e o único número em destaque. |
| Contrato | Uma por cláusula ("Cláusula N" 12px `font-medium`) | Texto integral em 13px `leading-relaxed`, fonte do manual por último em 12px. |

Porquê: entre faixas, formulário e folha corrida, o formulário foi escolhido por ser o que mais
parece o papel que a faturista conhece; os três documentos usam a mesma folha para o painel ler
como um conjunto. Célula só aparece para dado que o fato tem — nada de célula vazia de enfeite.

## 3. Números

- Todo valor e código: `tabular-nums`.
- Dinheiro sempre alinhado à direita, na mesma coluna, formatado por `formatarReais`.
- Um único número em destaque por documento (o glosado, `text-destaque font-semibold`). Os demais, código da glosa incluído,
  em `font-medium` ou peso normal.
- Códigos (TUSS, glosa) não são dinheiro: alinhados à esquerda, com rótulo antes.

## 4. Rótulos

- Em linguagem de quem fatura: "Valor apresentado", "Pago pela operadora", "Código TUSS",
  "Nº da guia" (curto o bastante para uma linha na caixa). Nunca nome de campo do código (`valorFaturado`, `numeroCarteira`).
- A escala é a do app (`index.css`): 12px `text-xs` (rótulo, nota), 13px `text-corpo` (valor e
  texto para ler), 15px `text-destaque` (título do documento e o glosado da conta). Nada fora dela.
- Rótulo acima do valor (células, cabeçalhos de tabela): 12px `text-muted-foreground`.
- Texto de estado é frase: "Não preenchido", com maiúscula, igual em todas as vistas.
- Rótulo vem antes do valor (acima nas caixas, à esquerda nas listas), nunca depois.

## 5. Ausência — três casos, três aparências

| Caso | Aparência | Texto |
|---|---|---|
| Campo obrigatório vazio (é a razão da glosa) | Borda tracejada `warning`, texto `warning-foreground` | "Não preenchido" |
| Campo existe mas não entra no recurso | `—` em `muted-foreground/60` | Nota uma vez por documento explicando o `—` |
| Documento/trecho sem nenhuma citação | Frase em `muted-foreground` no lugar do conteúdo | Diz o que não há: "O recurso não cita nenhuma linha deste demonstrativo." |

Porquê: "faltando" é um problema; "não usado" não é; misturar os dois faz a faturista corrigir o
que não precisa.

**Nunca inventar valor.** Se o fato não tem o dado, mostra-se `—` ou a frase de ausência — não
um placeholder que pareça real (carteira `0000…`, senha `••••`, ANS fictícia). Dado novo que a
tela precise entra primeiro como campo do fato em
`packages/core/src/domain/fatos-recurso/montar-fatos.ts`, com teste.

## 6. Agrupamento e densidade

- Células com `px-3 py-2`, separadas por filetes; cláusulas com `px-4 py-3`, `divide-y`.
- Um `Alvo` envolve o trecho inteiro que o fato prova (a fileira de células toda, a linha do demonstrativo toda, a cláusula
  toda) — nem menos (só o número) nem mais (o documento).
- Densidade de documento, não de dashboard: sem cards dentro de cards; a folha (`rounded-lg
  border bg-background`) é o único contêiner, sem sombra nem moldura em volta.

## 7. Seleção e cor

- Um só seletor no topo do painel: Guia | Demonstrativo | Contrato, no mesmo controle
  segmentado 12px (`bg-muted`, item ativo `bg-background shadow-xs`) usado no resto do app,
  e nada mais: sem setas nem contador (as setas logo acima são da glosa, e duas setas
  lado a lado confundem), sem rodapé. ↑↓ no teclado ainda andam entre citações. Sem barra de
  abas com sublinhado. Não há vista "Campos": o
  formulário já mostra cada valor lido e o tracejado marca o que falta.

- Selecionado/realçado é só `.citavel` (`index.css`). Nenhum outro estilo indica seleção, e
  nada dentro da folha usa fundo cinza (`bg-muted`): o chip de código é só borda.
- Hierarquia: título 15 semibold › glosado 15 semibold › valor 13 medium › título de seção
  12 medium › rótulo 12 normal muted. Texto para ler (cláusula, motivo) 13 normal. Todo
  conteúdo da folha alinha em `px-3`.
- Cores só dos tokens do tema. `warning` é a única cor de estado no painel.
- Ícones lucide em 14px (`size-3.5`), sempre ao lado de texto, nunca sozinhos com significado.

## Em aberto

- Mais de um item glosado na mesma guia: a conta vira tabela com uma linha por item e total?
- Motivo da glosa vem de uma tabela sintética (`motivos-glosa.ts`); na versão real, da tabela
  TISS de motivos — e o painel deve citar a versão da tabela.
