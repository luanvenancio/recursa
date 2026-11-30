# Roteiro de gravação — vídeo Hack Brasil (alvo 2:40, limite 3:00)

Princípios:
- **Os primeiros 3 segundos decidem tudo.** O jurado assiste dezenas de vídeos,
  então o vídeo abre com um número na tela e uma frase dita junto, sem logo e sem
  "olá, somos o time X".
- **Mostrar, não explicar.** O produto aparece antes dos 15 segundos.
- **Dinheiro na tela o tempo todo.** A trilha é Pagamentos & finanças, então todo
  corte termina mostrando um valor em R$.
- **Um único vilão:** dinheiro que a clínica já ganhou e não recebe.
- Legendas grandes e queimadas no vídeo, porque muitos jurados assistem sem som.

Ferramenta: Cap (cap.so) com zoom automático. Navegador em 1920×1080 com zoom
de 125%. Grave cena por cena.

---

## Cena 0 — Gancho (0:00–0:07)
Tela: fundo preto e o texto entrando palavra por palavra, em tipografia grande:
**"R$ 5,8 bilhões"** → embaixo, menor: *"retidos por planos de saúde em 2024"*.
Na fala, a primeira palavra já é o número, sem respirar antes.
> "Cinco vírgula oito bilhões de reais. É o que os planos de saúde seguraram dos
> hospitais em um ano. Dinheiro de atendimento que já foi feito."

Alternativa, se você preferir algo mais pessoal:
> "De cada sete reais que uma clínica cobra do convênio, um volta negado."

## Cena 1 — A dor (0:07–0:20)
Tela: corte seco para a fila real com o aviso amarelo
"R$ 7.514 vencem em até 7 dias".
> "Isso se chama glosa. A maior parte é erro de papel: uma autorização que não foi
> achada, um documento que faltou. Dava para recorrer, mas a faturista não tem
> tempo de montar cada recurso, e o prazo vence. O dinheiro some."

## Cena 2 — A promessa (0:20–0:25)
Tela: zoom no card **Recuperado pela clínica**, que ainda mostra R$ 0.
> "O Recursa transforma esse número em dinheiro no caixa. Olha."

## Cena 3 — Importar (0:25–0:40)
Ação: **Importar lote** com o lote de exemplo. A fila aparece.
> "Entra o lote TISS da clínica, validado contra o padrão oficial da ANS. Em
> segundos, [N] glosas, somando R$ [total]."

## Cena 4 — Prioridade (0:40–0:58)
Ação: zoom nas colunas **Retorno esperado** e **Prazo**, depois na faixa
"Não compensa recorrer".
> "A fila não é ordenada por valor, e sim por quanto deve voltar: o motivo, o
> histórico com cada operadora, a reincidência. O que vence primeiro aparece
> primeiro, e o que não compensa nem toma o tempo dela."

## Cena 5 — O recurso (0:58–1:40) · o momento "uau"
Ação: abrir a primeira glosa e dar zoom lento numa citação ao lado do texto.
> "Um clique e o recurso está escrito. Repara: cada frase aponta de onde veio. A
> cláusula do contrato, a regra da TISS, o dado da guia. A IA só redige. Quem
> decide o que é fato são regras que dá para auditar. Nada inventado, nada
> enviado sem ela aprovar."
Ação: a faturista edita uma palavra e aprova.

## Cena 6 — O dinheiro (1:40–2:00)
Ação: aviso de enviado → resultado → **Pagamentos**. O card "Recuperado" sobe.
> "A operadora responde, aqui de forma simulada, e o valor entra no extrato.
> R$ [valor] que estavam perdidos. Em [tempo], não em semanas."

## Cena 7 — Por que funciona (2:00–2:28)
Cortes de 4 segundos, com a legenda em destaque:
1. Diagrama de camadas → *"Domínio puro, com um port para cada integração"*
2. `bun run check`, acelerado → *"315 testes, 0 falhas"*
3. XSD da ANS → *"Padrão oficial TISS 4.03"*
4. Schema Zod do LLM → *"Toda saída da IA é validada"*
> "Por baixo: domínio puro e testado, validação contra o padrão oficial da ANS, e
> toda saída da IA checada antes de entrar no sistema. A IA escreve, e as regras
> decidem."

## Cena 8 — Fechamento (2:28–2:40)
Tela: fundo preto e **"R$ 5,8 bi"** riscado, trocado pelo valor que a demo recuperou.
Depois, o logo Recursa com a frase.
> "Glosa não é perda. É dinheiro esperando alguém recorrer. Recursa."

---

## Checklist
- [ ] Reiniciar a demo antes de gravar, para o card começar em R$ 0
- [ ] Ensaiar uma vez e preencher [N], [total], [valor] e [tempo]
- [ ] Gancho: o número aparece no frame 1, sem fade-in vindo do preto
- [ ] Duração abaixo de 2:50 e legendas revisadas
- [ ] Link não listado abrindo numa aba anônima, colado no painel e no README

## Fontes do gancho (confira antes de publicar)
- Anahp, 2024: R$ 5,8 bi retidos em glosas, cerca de 15,9% do faturado (85 hospitais).
- Anahp, 2º tri de 2025: glosa inicial de 14,6%, cerca de 1 em cada 7 reais.
