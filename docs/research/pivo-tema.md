# Mudar o tema? Pesquisa de ideia vencedora e opções de pivô

Pesquisa feita em 23/11/2026, sete dias antes do prazo (30/11, 23h59).
Nenhum código tocado. Fontes no fim.

## Resposta curta

**Não troque o tema inteiro agora. Generalize a narrativa e guarde a troca para a final.**

- O regulamento dá peso igual a quatro notas e desempata por **execução técnica**
  ("se o produto funciona e está completo"). O Recursa já tem o fluxo inteiro
  funcionando, com testes, LLM real e checagens. Um pivô em sete dias troca isso
  por um produto pela metade.
- Os jurados entrevistados pelo Devpost citam como sinal de alerta a **ideia
  "encaixada" para o concurso** e a ideia ambígua. Um tema trocado na última semana,
  sem pesquisa, cai nisso.
- O que falta ao projeto não é o tema. É **demo no ar, vídeo e conversa com
  usuária real**. Essas três coisas são o que separa um projeto que funciona de um
  que ganha.
- A final de 12/12 recomeça as notas do zero e pede que o time construa no local.
  É ali que um **segundo caso de uso** sobre o mesmo motor rende mais: prova que a
  arquitetura é geral, ao vivo, na frente do júri.

Se mesmo assim quiser trocar, a melhor opção é a **C (recebíveis de cartão do
pequeno lojista)**: mesma trilha, cerca de 65% de reaproveitamento, e uma dor que
qualquer jurado já sentiu ou ouviu.

## 1. O que o Hack Brasil avalia

Fonte: [regulamento](https://hackbrasil.com/regulamento), atualizado em 18/11/2026.

| Ponto | Regra | O que significa para nós |
|---|---|---|
| Notas (9.1) | Execução técnica, implementação técnica, impacto, comunicação. Peso igual, 0 a 10 cada | Não há nota para ideia original nem para modelo de negócio |
| Desempate (9.5) | Execução técnica, depois impacto | "Funciona e está completo" vale mais que tema novo |
| Corte (9.4) | Mínimo de 20 em 40 para a final | Média 5 em cada nota |
| Final (9.3) | Notas recomeçam do zero; constrói no local | Guardar algo visível para construir lá |
| Prêmio (10.1) | Classificação geral, sem prêmio por trilha | Competimos contra as sete trilhas |
| Congelamento (8.4) | Sem commit de 30/11 a 12/12 | O deploy precisa aguentar duas semanas parado |
| Impacto | "o efeito sobre o problema e o público da trilha" | Precisamos de evidência de dor e, idealmente, de usuário |
| Patrocinador (6.3) | Ferramenta de patrocinador não dá ponto extra | AbacatePay só vale se servir ao produto |

Trilhas: meio ambiente, cultura, educação, saúde, pagamentos e finanças,
cibersegurança, logística e automação. Saúde proíbe dados reais de paciente e
diagnóstico automático; pagamentos proíbe apostas, pirâmides e rendimento
garantido.

## 2. O que costuma ganhar hackathon

Não existe estudo sério sobre isso. O que há são relatos de jurados e de
competidores frequentes. Os pontos abaixo aparecem em mais de uma fonte.

1. **Uma demo que funciona ao vivo.** É o diferencial mais citado. Um projeto
   simples que o júri entende vence um ambicioso com demo confusa
   ([Kurbaitaev](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l),
   [Devpost](https://info.devpost.com/blog/hackathon-judging-tips)).
2. **Um fluxo completo, de ponta a ponta.** Um caminho bem feito vale mais que
   quatro pela metade. Escopo estreito pontua melhor que "plataforma".
3. **Problema que o júri sente.** Se quem assiste não sente a dor, nada do que foi
   construído convence. O jurado não é faturista.
4. **Dizer o que é na primeira frase.** "Ferramenta que faz X para Y", antes de
   qualquer contexto. Os primeiros 30 segundos definem a nota.
5. **IA essencial, não decorativa.** A pergunta é se o resultado existiria sem ela.
   Demo deve mostrar uma transformação visível, não só uma caixa de chat
   ([Beaulieu](https://dev.to/jsb-securedme/what-ai-hackathon-winners-actually-have-in-common-1kla)).
6. **Nomear a limitação.** Admitir o que quebra primeiro aumentou notas nas
   planilhas de um jurado.
7. **Código que sustenta o vídeo.** Site bonito com pouco código no GitHub pesa
   contra (Devpost, jurado da Databricks).
8. **Problema real, para pessoas reais, com um momento de "aha"**
   ([RevenueCat](https://www.revenuecat.com/blog/engineering/how-to-win-shipaton-part-1-coming-up-with-an-idea/),
   autor com 45 vitórias em 70 hackathons).

### Como validar uma ideia de hackathon

- Comece pelo problema, não pela ferramenta.
- Converse com 3 a 5 pessoas do público antes de construir muito. Pergunte, não
  venda ([Superteam](https://superteamde.gitbook.io/superteamde/hackathon-hub/idea-validation)).
- Escreva a frase de uma linha antes da arquitetura.
- Ação vale mais que opinião: uma pessoa que topa testar ou diz quanto pagaria
  vale mais que dez que acham legal.
- Sem usuário, use evidência pública: reclamações em órgão público, dado de
  regulador, manual de operadora, jurisprudência.

## 3. Como o Recursa se sai hoje

| Critério | Nota provável | Por quê |
|---|---|---|
| Execução técnica | Alta | Fluxo completo do upload ao pagamento, 250+ testes, XSD oficial |
| Implementação técnica | Alta | Ports e adapters, domínio puro, LLM real atrás de Zod, fatos citados |
| Impacto | Média | Dor documentada (manuais de operadora, ANS), mas nenhuma usuária ouvida |
| Comunicação | Incerta | Glosa e TISS são jargão; o júri precisa entender em 20 segundos |

O ponto fraco é **comunicação e impacto**, não o tema. A abertura "R$ 13.894 em
glosas vencem em 7 dias" já resolve parte disso. Uma frase real de faturista
resolveria o resto.

## 4. O que o projeto tem que serve a outros temas

O Recursa, por baixo da glosa, é um motor de **"recuperar dinheiro que alguém
cobrou ou reteve errado, antes do prazo"**:

| Peça | Onde está | Reaproveitável em outro tema? |
|---|---|---|
| Ler e validar XML contra XSD oficial | `lote-xml`, `validador-xsd.ts` | Só em temas com XML fiscal (NF-e, CT-e) |
| Conciliar esperado × recebido, em 4 categorias | `conciliacao` | Sim, em qualquer tema |
| Regras de contrato com fonte pública | `validacao-contrato`, regras públicas | Sim |
| Fila por valor × chance × prazo, "vale / não compensa" | `fila` | Sim |
| Fatos citáveis antes do LLM; LLM só redige | `fatos-recurso`, `justificativa` | Sim, é o diferencial técnico |
| Checagens que bloqueiam o envio | `checagens` | Sim, mudando as regras |
| Aprovação humana antes de enviar | `aprovar-enviar.ts` | Sim |
| Resposta simulada, pagamento, taxa só pelo êxito | `OperadoraPort`, `PaymentPort` | Sim |
| Demo isolada por visitante, deploy | `visitantes.ts`, Docker | Sim |
| Gerador sintético com erros injetados e precisão/recall | `scripts`, gerador | Sim, refazendo os dados |
| Telas de fila, gaveta, revisão, resultado | `apps/web` | Sim, trocando textos e colunas |

## 5. Opções de tema

Reaproveitamento estimado por leitura da estrutura, não medido.

| Opção | Trilha | Dor validada? | Júri entende? | Reaproveita | Risco em 7 dias |
|---|---|---|---|---|---|
| A. Manter glosa, mudar a narrativa | Pagamentos | Média (manuais, ANS) | Médio | 100% | Baixo |
| B. Motor geral, glosa + 2º caso na final | Pagamentos | Média | Alto | 100% agora | Baixo |
| C. Recebíveis de cartão do pequeno lojista | Pagamentos | Média (imprensa, STJ, Mastercard) | Alto | ~65% | Alto |
| D. Auditoria de frete por CT-e | Logística | Baixa (só blogs de fornecedor) | Baixo | ~80% | Alto |
| E. Cobrança indevida do consumidor | Pagamentos | Alta (Anatel, Senacon) | Muito alto | ~50% | Muito alto |

### A. Manter glosa, mudar a narrativa

Só comunicação. Abrir pelo dinheiro com prazo, uma frase de identidade
("Glosa tem prazo de validade"), chamar o júri para o lado da clínica: "a
operadora segurou R$ X da sua clínica e você tem 7 dias para pedir de volta".

### B. Motor geral, com a glosa como primeiro caso (recomendada)

Mesmo produto, mesma submissão. O vídeo fecha com uma frase: "o mesmo motor serve
para qualquer cobrança com contrato e prazo". Na final, constrói ao vivo um
segundo caso (C, por exemplo) trocando só regras, dados e textos. Isso transforma
a obrigação de construir no local em prova de arquitetura, que é exatamente a nota
de implementação técnica.

Para funcionar, o domínio precisa aceitar "vertical" como configuração. Vale
confirmar antes da final quanto do `core` assume glosa no nome dos tipos.

### C. Recebíveis de cartão do pequeno lojista

"A maquininha cobrou acima do contratado e o chargeback tem prazo para contestar."

- **Evidência:** reportagem do Estado de Minas (fev/2026) sobre comerciante com taxa
  contratada de 1,2% descontada a 3,8%. Mastercard diz que o lojista tem de 20 a 45
  dias para contestar chargeback e perde automaticamente se perder o prazo. O STJ
  considerou abusiva, em set/2025, a cláusula que joga todo o risco do chargeback no
  lojista. Valor médio de chargeback no Brasil: US$ 91 (Mastercard, via blog).
- **Encaixe:** conciliação vendas × repasse da adquirente, fila por valor × chance ×
  prazo, dossiê com evidência citada, aprovação, taxa por êxito. A estrutura do
  domínio é quase a mesma.
- **Perde:** TISS e XSD (o arquivo de adquirente é texto posicional ou CSV), toda a
  pesquisa de manuais de operadora, a página de revisão escrita para glosa.
- **Concorrência:** Chargeflow e similares atendem e-commerce grande lá fora;
  conciliação de cartão existe em ERPs brasileiros. Não pesquisei a fundo.
- **Lacuna:** nenhum lojista ouvido; não há dado público de quanto o pequeno
  comércio perde com taxa errada.

### D. Auditoria de frete por CT-e

Tecnicamente o mais próximo: CT-e é XML fiscal com XSD público, e auditoria de
frete compara o CT-e com a tabela contratada. Mas a evidência achada é só de
fornecedores de software, sem número confiável, e o júri não sente essa dor.
Muda para a trilha Logística.

### E. Cobrança indevida do consumidor

A dor mais bem documentada: a Anatel registrou 435.809 reclamações de cobrança em
2025, alta de 13,6%; a Senacon contou 3.061 queixas de cobrança indevida em bancos
só de janeiro a abril de 2025. Qualquer jurado já passou por isso. Mas troca o
público (pessoa física), o documento (fatura em PDF, que exige extração nova), e a
cobrança por êxito não fecha com valores pequenos. Também chega perto de
aconselhamento jurídico. É ideia para outro hackathon, não para sete dias.

## 6. Plano para os 7 dias, com a opção B

| Quando | O quê |
|---|---|
| 23 a 24/11 | Commitar o que está no disco; deploy no Railway; dois navegadores no link público |
| 23 a 26/11 | Três conversas com faturistas (grupos de faturamento médico no LinkedIn e WhatsApp, conhecidos em clínica). Pedir uma frase autorizada para o vídeo |
| 25/11 | Frase de identidade e roteiro do vídeo; ensaiar os primeiros 30 segundos |
| 26 a 27/11 | Gravar e editar o vídeo de até 3 minutos |
| 28 a 29/11 | Último commit, redeploy, submissão |
| 30/11 | Só conferir links |
| 1 a 11/12 | Sem código. Desenhar o segundo caso (C) no papel: regras, dados, textos |
| 12/12 | Construir o segundo caso ao vivo na final |

## 7. O que ainda é suposição

- Nenhuma usuária foi ouvida, nem para glosa nem para as alternativas.
- Os números de reaproveitamento são estimativas pela estrutura de pastas.
- As dicas de jurados são opinião de poucas pessoas, não critério oficial; o
  regulamento do Hack Brasil tem prioridade.
- Não procurei vencedores de edições anteriores do Hack Brasil; a busca só achou
  um evento com nome parecido ("Hacking Brasil", da Chiliz), sem detalhes.
- Não confirmei se a demo já está no ar.

## Fontes

- [Hack Brasil, regulamento](https://hackbrasil.com/regulamento) e [página inicial](https://hackbrasil.com/)
- [Devpost, conselhos de cinco jurados](https://info.devpost.com/blog/hackathon-judging-tips)
- [Kurbaitaev, notas de um ano julgando hackathons](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l)
- [RevenueCat, como escolher a ideia](https://www.revenuecat.com/blog/engineering/how-to-win-shipaton-part-1-coming-up-with-an-idea/)
- [Beaulieu, o que vencedores de hackathon de IA têm em comum](https://dev.to/jsb-securedme/what-ai-hackathon-winners-actually-have-in-common-1kla)
- [Superteam, validação de ideia](https://superteamde.gitbook.io/superteamde/hackathon-hub/idea-validation)
- [Estado de Minas, falhas em taxas de maquininha](https://www.em.com.br/mundo-corporativo/2026/02/7347700-falhas-em-taxas-afetam-pmes-que-usam-maquininhas.html)
- [Mastercard, prazo de contestação de chargeback](https://www.mastercard.com/br/pt/news-and-trends/Insights/2024/how-can-merchants-dispute-credit-card-chargebacks.html)
- [Conjur, STJ e cláusula de chargeback](https://www.conjur.com.br/?p=862630)
- [Anatel, panorama de reclamações 2025](https://www.gov.br/anatel/pt-br/assuntos/noticias/anatel-registra-aumento-nas-reclamacoes-de-servicos-de-telecomunicacoes-em-2025/panorama_de_reclamacoes_2025.pdf)
- [Portal Tela, queixas contra bancos em 2025 (Senacon)](https://www.portaltela.com/noticias/economia/2025/05/27/aumentam-em-61-as-reclamacoes-sobre-credito-consignado-em-bancos-e-financeiras/)
- [Senior, auditoria de frete](https://www.senior.com.br/blog/auditoria-de-frete)
