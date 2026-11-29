# Prompt: revisão de UI do Recursa

Cole isto numa sessão nova, trocando `<TELA>` pela tela ou rota a revisar
(ex.: `/pagamentos`, `/glosas`, `apps/web/src/telas.tsx#TelaPagamentos`).

---

Revise a UI de `<TELA>` em apps/web contra a filosofia de produto abaixo.
Não altere código nesta etapa: primeiro liste, depois eu decido.

## Filosofia (o critério da revisão)

1. **Uma pergunta por tela.** Escreva em uma frase a pergunta que a tela
   responde. Se precisar de "e", são duas telas ou uma coisa sobrando.
2. **Batendo o olho, a pessoa sabe o próximo passo.** Se não há próximo
   passo, a tela não inventa um (sem botão, aviso ou link "só porque sim").
3. **Pouco dado.** Cada número, coluna e rótulo precisa mudar uma decisão.
   Contagem solta, conta linha a linha e auditoria vão para o detalhe,
   não para a tela.
4. **Poucos primitivos, o resto derivado.** Nomeie os primitivos da tela
   (ex.: pendência = {frase, valor, prazo, verbo}; movimento = {guia,
   motivo, operadora, recuperado, taxa}). Tudo o que aparece deve ser um
   primitivo ou uma soma/agrupamento deles. Aponte o que não é.
5. **Cada número aparece uma vez.** Se o total está no título e no rodapé,
   um dos dois sai.
6. **Mesma linguagem entre telas.** Tabela com o Data Grid do ReUI, cabeçalho
   com ícone, `Moeda`, `OperadoraRotulo`, as mesmas palavras para as mesmas
   coisas (ex.: "Recuperado", "Taxa", "Ficou" nas colunas e na conta).
7. **Cor só onde há urgência.** Ícones no tom neutro do sistema; a cor fica
   só no ponto do Prazo, como na tabela de Glosas. Estado sem ação (ex.:
   recurso negado) é texto neutro, sem ponto, badge ou link.
8. **Sem features por precaução.** Filtro, aba, agrupamento que fecha,
   seletor de período: só entram se o caso de uso existe agora, com os
   dados que temos. Cada feature nova muda a relação com as outras; poucas
   coisas mantêm a tela pensável.
9. **Sem "AI slop".** Avisos com ícone e cor para estado banal, frases
   explicativas que repetem o número, rótulos genéricos ("Recurso 1"),
   cartões decorativos.

## O que entregar

1. A pergunta da tela, em uma frase.
2. Os casos de uso de quem abre a tela, em ordem de importância, e o que
   ela **não** precisa responder.
3. Os primitivos e o que é derivado deles.
4. Uma lista de achados, cada um com: o elemento (arquivo:linha), qual
   princípio acima ele fere, e a proposta (quase sempre remover ou mover).
   Ordene do que mais atrapalha a leitura ao menos.
5. O que você manteria exatamente como está, e por quê.

Seja sincero: se uma escolha que eu fiz não serve, diga. Não proponha
features novas sem um caso de uso da lista do item 2.
