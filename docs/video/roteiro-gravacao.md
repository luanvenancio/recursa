# Roteiro de gravação — vídeo Hack Brasil · v4 (alvo 2:40, limite 3:00)

Princípios:
- **Os primeiros 3 segundos decidem tudo.** Abre com um número na tela e uma frase
  dita junto, sem logo e sem "olá, somos o time X".
- **Um ponto só para lembrar:** dinheiro que a clínica já ganhou e não recebe, e o
  Recursa recupera. Todo o resto serve a essa frase.
- **É um pitch, não um tour de funcionalidades.** Só entra na tela o que prova o ponto.
- **Dinheiro na tela o tempo todo.** Todo corte termina mostrando um valor em R$.
- **Um papel, não uma personagem:** "a faturista". Sem nome próprio: o jurado se põe no lugar de quem fatura.
- **Uma virada:** a glosa quase sempre cai quando alguém contesta. O problema não é a
  glosa ser justa, é ninguém ter tempo de contestar.
- **Um laço aberto:** na Cena 2 o card está zerado e prometemos que não vai ficar assim.
- **Frase-assinatura, sempre igual:** "A IA escreve. As regras decidem."
- **Benefício em letra grande, tecnologia em letra pequena.**
- **Uma cor só para R$:** o mesmo verde do card "Recuperado" (`emerald-600`), nas
  legendas e nas telas pretas.
- **Sem tempo morto:** toda espera (geração do recurso, esqueleto de carregamento) é
  acelerada ou cortada na edição.
- **Sem desculpas:** nada de "é só um protótipo" ou "ainda está cru".

Ferramenta: Cap (cap.so) com zoom automático. Navegador em 1920×1080 com zoom de 125%,
URL da demo nos favoritos (não digitar ao vivo). Grave a tela cena por cena e a voz
separada.

Marcações na fala: `/` pausa curta · `//` pausa longa · **negrito** = ênfase ·
`…` = frase suspensa.

## Estado da demo (seed padrão, seed 42)

Medido em 30/11 com `criarDepsDemo()`; **confira no ensaio**, porque o relógio da
demo e qualquer mudança no gerador alteram os números:
- Depois do reset a fila **já tem glosas**: 69 ativas, R$ 22.110 glosados, R$ 6.644
  de retorno esperado, 35 marcadas "Não compensa recorrer".
- O topo da fila tem três glosas da mesma operadora (op-gama, código 1801, vencendo
  em 3 dias). Abra a primeira na Cena 5.
- "Lote válido" (Carregar exemplo) **acrescenta** glosas à fila, com aviso do que o
  lote trouxe e as linhas marcadas.

Ou seja: a fila nunca está vazia. A Cena 1 mostra a fila logo depois do reset, e a
Cena 3 mostra o lote do mês chegando *em cima* dela.

---

## Cena 0 — Gancho (0:00–0:08)
Tela: fundo preto e o texto entrando palavra por palavra, já no frame 1:
**"R$ 5,8 bilhões"** → menor: *"retidos por planos de saúde em 2024"* → bem pequeno:
*"85 hospitais · Anahp · dados de 2024"*.
> "Cinco vírgula oito **bilhões** de reais. // Retidos pelos planos de saúde em
> 2024. / Só em **oitenta e cinco** hospitais."

## Cena 1 — A dor e a virada (0:08–0:24)
Tela: corte seco para a fila (estado logo após o reset) com o aviso amarelo
"R$ [urgente] vencem em até 7 dias".
Legenda pequena, junto da fala dos dois terços:
*"Anahp, 2024: de 15,89% glosado, cerca de 2% é mantido no fim"*.
> "Isso se chama **glosa**. // E mais de dois terços dela **cai** / quando alguém
> contesta. // Mas a **faturista** da clínica / não tem tempo de montar
> cada recurso. / O prazo vence… / e o dinheiro **não volta**."

## Cena 2 — A promessa (0:24–0:29)
Tela: zoom no card **Recuperado pela clínica** (sidebar), mostrando R$ 0.
> "Esse card aqui tá **zerado**. // Até o fim desse vídeo… / não vai estar."

## Cena 3 — O lote do mês (0:29–0:42)
Ação: **Importar lote** → Carregar exemplo → **Lote válido**. Aparece o aviso do lote e
as linhas novas marcadas.
Legenda pequena: *"Lote TISS validado contra o XSD oficial da ANS"*.
> "Chega o lote do mês. // Em segundos: / mais **[N]** glosas na fila. / R$
> **[total]** parados."

## Cena 4 — Prioridade (0:42–0:58)
Ação: zoom nas colunas **Retorno esperado** e **Prazo**, depois numa linha
"Não compensa recorrer" com valor alto e retorno baixo.
> "Repara na ordem. / Não é pelo valor. / É por quanto deve **voltar**, / pelo
> motivo da glosa e pelo histórico de cada operadora. // O que vence primeiro, /
> aparece primeiro. / E quase metade da fila… / nem toma o tempo **dela**."

## Cena 5 — O recurso (0:58–1:38) · o momento "uau"
Ação: abrir a primeira glosa. **Acelere ou corte o esqueleto de carregamento.** Clique
numa citação e deixe a fonte aparecer; zoom lento nela.
> "Um clique. / E o recurso está **escrito**. // Olha cada frase: / ela mostra de
> onde veio. / A cláusula do contrato. / A regra da TISS. / O dado da guia. //
> Nada inventado. / E nada sai sem a faturista **aprovar**."

Ação: a faturista troca uma palavra (zoom do Cap no trecho editado) e aprova. 3 a 4
segundos só com ação e trilha, sem fala.
> "A IA **escreve**. / As regras **decidem**."
Legenda: *"Regras auditáveis decidem o que é fato"*.

## Cena 6 — O dinheiro (1:38–2:00)
Ação: aviso de enviado → resultado → **Pagamentos**. O card "Recuperado" na sidebar
sobe com a animação. Segure 2 segundos depois que ele parar.
> "A operadora responde, / aqui a resposta é simulada, / e o valor cai no
> extrato. // R$ **[valor]** / que iam ficar pra trás. // Em **[tempo]**."

[tempo] é o cronômetro real do ensaio, da importação até o pagamento.
Se tiver o número com fonte, acrescente: "À mão, cada recurso leva [tempo manual]."

## Cena 7 — Por que funciona (2:00–2:24)
Cortes de 4 segundos, benefício grande e tecnologia pequena:
1. `bun test`, acelerado → **"[testes] testes, 0 falhas"** (rode no dia; hoje são 315)
2. XSD da ANS → **"Padrão oficial TISS 4.03"**
3. Schema Zod do LLM → **"Toda resposta da IA é checada antes de entrar"** / *Zod*
4. *(opcional, se sobrar tempo)* Diagrama de camadas → **"Ligar uma operadora nova é
   escrever um conector, não mudar o sistema"** / *um port por integração*
> "Por baixo, / engenharia de verdade. // **[Trezentos e quinze]** testes. /
> Validação no padrão oficial da ANS. / E toda resposta da IA é checada / antes de
> entrar no sistema."

Modelo de negócio (decidir antes de gravar; entra só se for verdade):
> "E a clínica só paga sobre o que **recuperar**."

## Cena 8 — Fechamento (2:24–2:40)
Tela preta. Primeiro **"R$ [valor] recuperados em [tempo]"** (verde). Depois
**"R$ 5,8 bi"**, grande. Por último, o logo Recursa com a frase e o link da demo.
> "Glosa não é **perda**. // É dinheiro esperando alguém **recorrer**. ///
> Recursa."

O final tem que ser óbvio: frase, logo, 2 segundos parado. Sem fade longo.

---

## Gravação da voz
- Voz separada da tela. Cômodo pequeno e abafado, microfone a um palmo, de lado.
- Respire antes do número e corte a respiração na edição.
- Energia 20% acima do natural. Em pé, com um leve sorriso nas cenas 2, 5 e 6.
- Fale para uma pessoa só.
- Três tomadas por cena: lendo; contando com suas palavras; a melhor de novo.
  Se a segunda ficar melhor que o roteiro, mude o roteiro.
- Finais descendentes em "zerado", "aprovar", "decidem" e "recorrer". Só o
  "Até o fim desse vídeo…" fica suspenso.
- Se uma cena estourar, corte palavras, não velocidade.
- Aqueça 2 minutos: vibração de lábios, "mmmm", um trava-língua.

## Checklist
- [ ] Notificações do sistema desligadas, celular no silencioso, abas extras fechadas
- [ ] Reiniciar a demo (`POST /demo/reset`) antes de gravar: card em R$ 0
- [ ] Ensaiar com cronômetro e preencher [urgente], [N], [total], [valor] e [tempo]
- [ ] Rodar `bun test` no dia e atualizar [testes]
- [ ] Decidir a frase de modelo de negócio (só se for verdade)
- [ ] Esqueleto de carregamento acelerado ou cortado na Cena 5
- [ ] Gancho: número no frame 1, fonte "Anahp · 85 hospitais" visível
- [ ] Mesma cor de R$ em todas as legendas
- [ ] Duração abaixo de 2:50 e legendas revisadas
- [ ] Assistir uma vez sem som: dá para entender só pelas legendas?
- [ ] Mostrar para alguém de fora: "o que esse produto faz?"
- [ ] Link não listado abrindo numa aba anônima, colado no painel e no README

## Gancho alternativo, com dado de 2025
Tela: **"16 de cada R$ 100"** → embaixo: *"glosados de início nos hospitais Anahp em 2025"*.
> "De cada cem reais / que os grandes hospitais privados cobraram dos planos em
> 2025, / **dezesseis** ficaram presos na glosa."
Se usar, a Cena 8 volta a "16 de cada R$ 100" em vez de "R$ 5,8 bi".

## Dados mais recentes (Observatório Anahp 2026, dados de 2025)
- Glosa inicial gerencial: 15,93% em 2025 (15,89% em 2024).
- Glosa aceita contábil (perda definitiva): 1,72% da receita bruta de convênios em
  2025; 1,61% no 1º tri de 2026.
- Prazo médio de recebimento: 77,35 dias em 2025.
- Não há valor em R$ atualizado equivalente aos 5,8 bi (pesquisa à parte, 85 hospitais).
- Evite "R$ 15,8 bilhões travados": é projeção, não medição.
- Não divida 1,72% por 15,93%: bases de cálculo diferentes.

## Fontes do gancho (confira antes de publicar)
- Anahp, 2024: R$ 5,8 bi retidos em glosas, ~15,9% do faturado (85 hospitais).
- Anahp, 2024: glosa inicial de 15,89%, ~2% mantido ao fim; mais de 2/3 não se sustenta.
- Anahp, 2º tri de 2025: glosa inicial de 14,66%, ~1 em cada 7 reais.
- Todos os dados são de hospitais Anahp, não de clínicas. Não diga "de cada sete reais
  que uma clínica cobra, um volta negado".
