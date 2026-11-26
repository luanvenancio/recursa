# Painel de documentos — regras de apresentação

Rascunho. Vale para o painel lateral da revisão (`apps/web/src/lab/documento/LabDocumento.tsx`)
e para qualquer tela que mostre de onde vem um fato do recurso. Cada regra tem um porquê; se uma
tela precisar quebrar uma, a regra muda aqui primeiro.

## 1. O que vem primeiro

A faturista abre o painel para responder "a operadora tem razão?". A ordem de leitura é:

1. **Valor glosado** — o maior número da tela do documento onde ele aparece.
2. **Código e motivo da glosa** — código em chip, motivo em palavras logo abaixo.
3. **O que falta** — campo não preenchido, prazo vencido. Contado no cabeçalho do documento
   ("2 pendências no recurso"); o aviso de prazo vem antes dos dados; o campo vazio fica no
   lugar dele no formulário, para ser reconhecido.
4. O resto (identificação, procedimento) como contexto.

Porquê: são as três coisas que decidem se vale recorrer; o resto confirma que é a guia certa.

## 2. Cada documento tem uma forma

| Documento | Forma | Regra |
|---|---|---|
| Guia SP/SADT | Formulário em caixas numeradas | Reconhecível para quem preenche guia. Numeração ilustrativa, nunca a do padrão TISS. |
| Demonstrativo | A conta | `Apresentado − Pago = Glosado`, com sinais na margem esquerda e total abaixo de um filete. |
| Contrato | Cláusula citável | Rótulo "Cláusula N" (11px), texto integral (13px, `leading-relaxed`), fonte do manual por último. |
| Campos | Lista rótulo → valor | Uma linha por campo, ✓ lido ou ponto de atenção, contagem por documento no cabeçalho. |

Porquê: a forma diz de qual papel o dado saiu sem precisar ler o título.

## 3. Números

- Todo valor e código: `tabular-nums`.
- Dinheiro sempre alinhado à direita, na mesma coluna, formatado por `formatarReais`.
- Um único número em destaque por documento e por bloco de Campos (o glosado): na conta
  `text-base font-semibold`, em Campos `font-semibold`. Os demais, código da glosa incluído,
  em `font-medium` ou peso normal.
- Códigos (TUSS, glosa) não são dinheiro: alinhados à esquerda, com rótulo antes.

## 4. Rótulos

- Em linguagem de quem fatura: "Valor apresentado", "Pago pela operadora", "Código TUSS",
  "Nº da guia" (curto o bastante para uma linha na caixa). Nunca nome de campo do código (`valorFaturado`, `numeroCarteira`).
- Só dois tamanhos no corpo do documento: 13px (valor e texto para ler) e 11px (rótulo).
  Títulos de documento 14px `font-semibold`; o glosado da conta 16px. Nada de 10px ou 12px.
- Rótulo acima do valor (caixas da guia, seções): 11px `text-muted-foreground`.
  Rótulo ao lado do valor (lista de Campos): 13px `text-muted-foreground`, mesmo tamanho do
  valor para alinhar a linha; a diferença fica só na cor.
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

- Seções com título 11px `font-medium` e `space-y-1.5` até o conteúdo; entre seções `space-y-4`.
- Um `Alvo` envolve o trecho inteiro que o fato prova (a linha toda, a conta toda, a cláusula
  toda) — nem menos (só o número) nem mais (o documento).
- Densidade de documento, não de dashboard: sem cards dentro de cards; a folha (`rounded-lg
  border bg-background`) é o único contêiner.

## 7. Seleção e cor

- Selecionado/realçado é só `.citavel` (`index.css`). Nenhum outro estilo indica seleção.
- Cores só dos tokens do tema. `warning` é a única cor de estado no painel; `success` só no ✓
  de Campos.
- Ícones lucide em 14px (`size-3.5`), sempre ao lado de texto, nunca sozinhos com significado.

## Em aberto

- Mais de um item glosado na mesma guia: a conta vira tabela com uma linha por item e total?
- Motivo da glosa vem de uma tabela sintética (`motivos-glosa.ts`); na versão real, da tabela
  TISS de motivos — e o painel deve citar a versão da tabela.
- A tela fila usa `apps/web/src/lab/motivos.ts`, uma cópia da mesma tabela; deveria ler do domínio.
