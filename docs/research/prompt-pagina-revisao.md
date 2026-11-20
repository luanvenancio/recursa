# Prompt: continuar a página de revisão do recurso

Cole o bloco abaixo em uma sessão nova do Claude Code, na raiz do repositório.

---

Você vai iterar na **página de revisão do recurso** da Recursa (protótipo em `/lab/versoes`). Ela é uma das partes mais importantes e será protagonista da demo do Hack Brasil 2026 (vídeo de 3 min, trilha Pagamentos & finanças). Seja crítico: não embeleze o que já existe, questione se cada coisa merece estar na tela. O objetivo é **poucos detalhes, muito bem feitos, e tudo fazendo sentido entre si**.

## Leia antes de mexer

- `AGENTS.md` (regras de domínio que não se reabrem sem perguntar; sempre `bun`, nunca npm).
- `docs/research/problema-foco.md` (qual problema a interface resolve, para quem, o que fica de fora).
- `docs/spec/mvp.spec.md` (roteiro de demo e critérios de aceite) e `docs/data/synthetic.md` (o que os dados sintéticos têm de verdade).
- A página: `apps/web/src/lab/versoes/` → `PaginaRevisao.tsx` (a página), `EditorJustificativa.tsx` (Tiptap v3, parágrafo único, referências inline, menu `/`), `justificativa.ts` (texto sugerido e segmentos), `conferencia.ts` + `comparacao.tsx` (conferência), `revisao.tsx` ("Antes de aprovar", aviso e resposta), `useRevisao.ts` (fluxo de aprovar e ir para a próxima), `regras.ts` (checagens e provas), `Versoes.tsx` (a mesa de versões).
- O domínio que alimenta a página: `packages/core/src/domain/fatos-recurso/montar-fatos.ts` e `packages/core/src/application/gerar-recurso.ts`.

Rodar: `bun run dev:api` e `bun run dev:web`; abrir `http://localhost:5173/lab/versoes?gaveta=a`, clicar em "Recorrer" em qualquer linha. O ícone de frasco (barra de baixo) liga resultados de exemplo e "Simular erro na guia"; "Reiniciar demo" restaura a fila. Conferir tudo com `bun run check`.

## Já decidido (não reabra)

- Revisão **versão A**: uma coluna, nesta ordem: cabeçalho, conferência (tabela), justificativa, "Antes de aprovar". As versões B (lista) e C (lado a lado) ainda existem no código, mas estão em segundo plano; apague-as se A seguir.
- Topo e tabela da fila já aprovados e fixos (não mexa).
- Justificativa: **um parágrafo, até 500 caracteres, sem quebra de linha**, com fatos como referências sublinhadas e conferidas; saudação e despedida são texto normal, visível e editável; números digitados à mão ficam marcados "sem fonte".
- "Antes de aprovar": o que está feito vira **chip** no alto; o que falta fica **embaixo, em lista, com a descrição**, até ser resolvido; sem destaque verde quando tudo está pronto (o botão habilitado é o sinal).
- Conferência mostra **todas** as comparações (valor, guia, procedimento, erros da clínica), clínica contra operadora, não só uma frase de confiança.
- Barra do editor dentro do cartão (Inserir fato `/`, desfazer, refazer, Restaurar sugestão). Números tabulares na página, exceto dentro do parágrafo da justificativa. Centavos em cinza só nas colunas de dinheiro da fila.
- Estilo Attio: contido, cor só no dado. Âmbar = precisa de atenção, vermelho = erro, verde = verificado. Nada de badge, ícone ou painel novo sem uma razão que você consiga defender em uma frase.
- Dados 100% sintéticos; nenhum envio real; a faturista sempre aprova; só se paga se recuperar (taxa de êxito).

## Diagnóstico crítico do estado atual (confirme, discorde, priorize)

1. **A promessa central é encenada no front.** A regra do projeto é "o LLM só redige, o domínio decide o que é fato, cada afirmação cita fonte". Hoje o texto vem de `redacaoSugerida` (template no `lab`), e **a edição não muda o recurso que é enviado**. Se o júri perguntar, a demo mente. Esta é a lacuna mais séria. Não mexa no core sem perguntar ao usuário; proponha o caminho mínimo (por exemplo, o `LlmPort` fake devolvendo segmentos com fonte, validados por Zod na borda, e a aprovação enviando o texto editado) e peça decisão.
2. **A conferência quase não prova nada.** Guia e procedimento sempre "Batem" porque o recurso é montado da própria guia (tautologia), e o valor é o próprio motivo da glosa. Ela não responde "a operadora tem razão?". Para o motivo 1801 (autorização prévia), a única linha que discriminaria é "há autorização na guia?", e os dados sintéticos não a trazem. Decida com o usuário: ou o gerador sintético ganha ao menos **uma** linha que discrimina (autorização, prazo do recurso contra a data de hoje, cláusula do contrato), ou a conferência encolhe e cede espaço ao texto.
3. **Não há um foco dominante.** Tudo está em 13px cinza, o título é o motivo genérico da operadora (igual para dezenas de glosas) e o que muda de uma glosa para outra (valor, prazo, chance) fica em tamanho médio. O artefato mais importante, o texto que será enviado, tem o mesmo peso visual da conferência. A ação (Aprovar) vive num rodapé desabilitado, sem dizer o que está em jogo.
4. **"Antes de aprovar" tem ruído.** "Sem erros do sistema" é vago e "N fatos conferidos" repete o texto. A única ação humana real é "Tenho as provas em mãos", que é autodeclaração. Cada chip deve dizer o que foi checado ou sair.
5. **O momento de aprovar é fraco.** O resultado (a operadora pagou X, taxa Y, fica Z para a clínica) aparece numa linha cinza no topo da próxima glosa. É aqui que "só paga se recuperar" ganha vida e conversa com a tela Pagamentos.
6. **Os mesmos números têm nomes diferentes.** A fila diz "Retorno esperado R$ 231,60 · 40%"; a revisão diz "Chance de êxito Alta · 40%" e some com o retorno esperado; Pagamentos fala em taxa. Escolha um vocabulário e uma conta e use em todo lugar. Termos que vazam e merecem revisão: "Operadora ou contrato", "Falta", "Restaurar sugestão".
7. Limites conhecidos do protótipo: lista de provas por motivo é um mapa sintético em `regras.ts`; os documentos reais (demonstrativo, guia) não aparecem; "lote por motivo" nunca foi testado; mobile não é prioridade (a demo é desktop).

## O que fazer

Escolha **no máximo quatro** detalhes e faça-os muito bem. Antes de codar, devolva ao usuário uma proposta curta (o que você cortaria, o que mudaria, o que ficaria igual, com a razão de cada um) e espere o OK. Candidatos, nesta ordem de valor para a demo:

1. A verdade do texto: o que é enviado é o que o usuário aprovou, e cada trecho tem fonte (item 1 acima).
2. Um foco visual claro: o que importa de relance (quanto está em jogo, até quando, quanto se espera recuperar) e o texto como documento principal.
3. Uma conferência que discrimina de verdade, ou uma conferência menor (item 2).
4. O payoff de aprovar: o botão diz o que está em jogo e o resultado aparece com o valor pago, a taxa e o líquido da clínica, com os mesmos números da fila e de Pagamentos.

## Regras de coerência (a rubrica)

- Cada elemento da página precisa responder a uma pergunta da faturista que nenhum outro elemento responde. Se dois respondem a mesma, apague um.
- Um número, um nome, uma conta, em todas as telas.
- Uma ação primária por tela, sempre visível, com o efeito escrito nela.
- Cor significa uma coisa só. Sem cor para decorar.
- Texto de interface curto, em português, verbo no início dos botões, sem explicar o que a tela já mostra.

## Não faça

- Painéis, métricas, badges, gráficos ou animações novas "para impressionar".
- Reabrir as decisões da seção "Já decidido".
- Mexer em `packages/core` ou em `docs/data/synthetic.md` sem perguntar.
- Commitar ou dar push. Instalar dependência sem pedir (componentes: CLI do shadcn; ReUI só os itens gratuitos).

## Como trabalhar

- Sessão em modo de conversa primeiro: proposta, OK, só então código.
- Verifique no navegador (o painel embutido) a 1100px e a 320px; se a captura vier em branco, confira pelo DOM e diga que não viu a imagem. Não afirme o que não conferiu.
- Antes de terminar: `bun run check` e rode `/better-interface` na página, reportando os achados.
- Termine dizendo o que mudou, o que ficou de fora e quais limites do protótipo continuam.
