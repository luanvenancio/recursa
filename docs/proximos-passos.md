# Próximos passos até a submissão

Escrito em 15/11/2026. Prazo de submissão: **30/11/2026, 23h59** (Brasília).
Fontes: [regulamento do Hack Brasil](https://hackbrasil.com/regulamento),
`docs/research/dor-do-faturista.md`, `docs/research/problema-foco.md` e o estado
do repositório nesta data.

## Decisão de rumo (já tomada)

Manter recurso de glosa para clínica média, com cobrança só pelo êxito. Não
pivotar para operadoras, hospitais, consultório pequeno ou serviço gerenciado.
O regulamento dá quatro notas de mesmo peso (execução técnica, implementação
técnica, impacto, comunicação) e desempata por execução técnica. Não há nota
para modelo de negócio. Os 15 dias vão para entrega e prova.

## Onde estamos em 15/11

| Pronto | Estado |
|---|---|
| Fluxo completo: upload, validação XSD e contrato, conciliação, fila, recurso, aprovação, envio simulado, pagamento e taxa | Commitado (T01 a T21) |
| Demo isolada por visitante (cookie) e servidor único para front e API | No disco, sem commit |
| `Dockerfile` e `railway.json` | No disco; imagem nunca foi construída |
| Prazos e regras de recurso lidos em três manuais públicos, com fonte | No disco, sem commit |
| Checagens do recurso no domínio; envio reprovado é bloqueado (422) | No disco, sem commit |
| "Vale recorrer / não compensa" e resumo da fila no domínio e na API | No disco, sem commit |
| 252 testes, typecheck, lint e fronteiras de camada | Passando em 15/11 |

| Falta | Observação |
|---|---|
| Commit | Último commit é de 10/11; há 68 arquivos alterados ou novos, de duas sessões |
| Repositório público no GitHub | O git não tem remote |
| Demo no ar | Nada publicado |
| Vídeo de até 3 minutos | T23 |
| Tela consumindo as regras novas da API | O front ainda calcula por conta própria em `lab/versoes/regras.ts` |
| LLM real | T14; hoje a redação é um template |
| Conversa com faturista | Nenhuma até agora |

## P0: sem isto não há submissão

### 1. Commitar o que está no disco

- **Por quê:** cinco dias de trabalho de duas sessões só existem na pasta
  local. O júri avalia o último commit enviado até o prazo.
- **Como:** separar em commits por assunto (base do front e `/lab`; demo por
  visitante e deploy; regras públicas; checagens; recomendação). Rodar
  `bun run check` antes de cada um.
- **Pronto quando:** `git status` limpo e `bun run check` verde no último commit.

### 2. Repositório público no GitHub

- **Regra (6.1 e 6.7):** repositório criado depois de 04/11 às 21h, com todos os
  commits depois disso, público pelo menos até 15/12. O primeiro commit local é
  de 08/11, então o histórico atende.
- **Pronto quando:** o link abre sem login e mostra o último commit.

### 3. Demo no ar

- **Regra (7.2 e 7.3):** link de demo funcionando, no ar durante a avaliação.
- **Atenção ao congelamento (8.4):** de 30/11 a 12/12 não pode haver commit.
  O deploy final sai do último commit e precisa ficar de pé duas semanas sem
  mudança de código.
- **Como:** `bunx @railway/cli login`, depois criar o projeto, `railway up` e
  gerar o domínio. O `railway.json` já pede uma réplica, sem dormir, com sonda em
  `/api/health`. O estado é em memória; função serverless não serve.
- **Conferir:** custo do plano para manter o serviço até 12/12.
- **Pronto quando:** dois navegadores diferentes percorrem a demo no link
  público sem um interferir no outro.

### 4. Vídeo de até 3 minutos (T23)

- **Regra (7.2):** acessível sem login, mostrando o produto funcionando.
  Português ou inglês.
- **Roteiro:** o de `docs/research/problema-foco.md`. Abrir pelo dinheiro com
  prazo, não pelo XML. Os números da demo (seed 42) já sustentam a abertura:
  R$ 13.894,00 em 38 glosas vencem em até 7 dias.
- **Fechamento:** não usar "100% de precisão e recall" como prova. São erros
  que o próprio time injetou; vale como teste de regressão, dito assim.
- **Prazo interno:** gravado até 27/11, para sobrar margem.

### 5. Submissão no painel

Nome, frase de apresentação, descrição, trilha (Pagamentos & finanças), link do
repositório, link da demo, link do vídeo e aceite do regulamento. Frase
candidata: "Glosa tem prazo de validade."

## P1: o que sobe a nota

### 6. A tela mostrar o que a API já decide

É o item de maior efeito visível e depende só de front.

- **Abrir na fila**, não no Upload (`App.tsx` começa em `"upload"`). O jurado
  que clicar no link precisa ver o dinheiro com prazo em cinco segundos.
- **Topo:** usar `resumo` de `GET /fila` (quanto vence em 7 dias, estimativa).
- **Tabela agrupada:** usar `recomendacao` e `retornoEsperado` de cada item, com
  o corte visível e ajustável (`GET /fila?corte=`).
- **Gaveta do recurso:** usar `GET /recursos/:id/checagens`; mostrar a `fonte`
  quando houver, e o contador da justificativa (`dados.tamanho` de
  `dados.limite`). Tratar o 422 `checagem_reprovada` do envio.
- **Cláusula de prazo:** o fato traz `fonteUrl`, `fontePagina`,
  `fonteDocumento` e `fonteTrecho` em `dados`; dá para linkar o manual.
- **Recibo no final:** recuperado, taxa, quanto fica para a clínica.
- **Pronto quando:** `lab/versoes/regras.ts` não calcula mais recomendação nem
  checagem, e a tela principal usa a API.

### 7. LLM real, com o bloqueio à vista (T14)

- **Por quê:** o código não tem SDK de LLM. Se o vídeo disser "IA" e o adapter
  for o fake, a nota de implementação técnica cai.
- **Como:** adapter real atrás do `LlmPort`, saída validada por Zod como hoje.
  Respostas da demo em cache e o fake como reserva, para a demo pública não
  depender de rede nem gastar chave com visitante.
- **O momento do vídeo:** injetar uma afirmação sem fonte e mostrar o domínio
  recusando. É prova técnica para o júri, não dor de mercado.
- **Depende de você:** escolher o provedor e colocar a chave num `.env` local.
- **Pronto quando:** um recurso é redigido pelo LLM real e uma saída com fonte
  inexistente é recusada na tela.

### 8. Três conversas com faturistas

- **Por quê:** é a evidência que falta em toda a pesquisa. Nenhuma faturista
  viu o produto.
- **Perguntar:** quanto tempo gasta por glosa; quais glosas deixa de recorrer e
  por quê; se digita no portal ou sobe XML; se perde prazo; se pagaria por êxito.
- **Pronto quando:** três conversas anotadas em `docs/research/`, e, com
  autorização, uma frase real no vídeo.

### 9. Furos conhecidos do domínio

| Furo | Efeito | Correção |
|---|---|---|
| A operadora Alfa não aparece na fila da demo | O perfil mais rico (XML TISS, 500 caracteres, dois recursos) fica escondido | Carregar ao menos um lote da Alfa na demo |
| O prazo conta da data de envio do lote | Os manuais contam do pagamento ou do extrato; o número de dias é real, o marco é aproximado | Dar data ao demonstrativo e contar dela |
| Versão TISS exigida hoje não foi confirmada | O projeto valida 4.03.00; o exemplo do manual lido usa 4.02.00 | Conferir no site da ANS antes do vídeo |
| Canal, versão TISS e "itens do protocolo juntos" não têm checagem | Regras só registradas no contrato | Checar ao menos o canal, se sobrar tempo |

## P2: só se sobrar tempo

- **AbacatePay em sandbox (T15):** cobrar a taxa de êxito por Pix de teste
  reforça o enquadramento na trilha. Ferramenta de patrocinador não dá ponto
  extra (regra 6.3).
- **Manual do PAS/Serpro:** o servidor recusou a conexão em 15/11; tentar de novo.
- **Polish de interface (T22):** depois do item 6.

## Não fazer

- Postgres (T16): o estado em memória por visitante basta para a demo.
- Vender para operadoras, prevenção antes do faturamento, serviço gerenciado,
  multiusuário, integração real com portal, envio real.

## Calendário sugerido

| Quando | O quê |
|---|---|
| 16 a 17/11 | Itens 1 e 2 (commit e repositório público); primeiro deploy de teste |
| 16 a 20/11 | Marcar e fazer as conversas com faturistas (item 8) |
| 17 a 21/11 | Item 6 (tela consumindo a API, abrir na fila) |
| 19 a 23/11 | Item 7 (LLM real) e furos do item 9 |
| 24 a 25/11 | Ensaio completo da demo no link público; ajustes |
| 26 a 27/11 | Gravar e editar o vídeo |
| 28/11 | Deploy do candidato final; conferir com dois navegadores |
| 29/11 | Folga para imprevisto; último commit; redeploy; submissão |
| 30/11 | Só conferência dos links. Nada de código novo no dia do prazo |

## Depois da submissão

- **02/12:** anúncio dos finalistas (cinco por trilha, nota mínima de 20 em 40).
- **04/12, 23h59:** prazo para confirmar presença.
- **30/11 a 12/12:** repositório congelado; só slides, roteiro e ensaio.
- **12/12, São Paulo:** final presencial. As notas recomeçam do zero e os times
  terminam o projeto no local. Todos os integrantes precisam estar presentes;
  viagem por conta do time.
- **Guardar para o dia:** uma funcionalidade visível para construir na final
  (por exemplo, a data do demonstrativo no prazo ou o Pix da taxa de êxito).

## Decisões que dependem de você

1. Provedor de LLM e chave (item 7).
2. Confirmar Railway e o custo até 12/12 (item 3).
3. Quem procura as faturistas e por qual canal (item 8).
4. Como dividir o trabalho entre as duas sessões: hoje uma mexe no front
   (`/lab`) e a outra no core e na API.
