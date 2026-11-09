# Contrato T18b

**Task**: T18b: Web — tela de upload e validação do lote (XSD e contrato), com exemplos da demo

**Spec references**
- docs Task 18b (editada com a aprovação do usuário): "app de página única em português (Tailwind, sóbrio: fundo claro, vermelho/âmbar só para erro/alerta) com navegação por seções (Upload, Fila, Recurso, Pagamentos). A seção Upload tem seletores de arquivo (`.xml` e `.json`) e o botão 'Carregar exemplo' (T17d), envia para `POST /lotes` e mostra erros de XSD (linha + elemento), violações de contrato (regra, guia, campo) e, para lote aceito, o resumo (glosas conciliadas, linhas do demonstrativo sem correspondência). Pronto quando: erro de validação aparece com localização clara, com um lote de erro injetado, verificado no navegador."
- spec "Validação pré-envio": "Reportar cada violação com localização no XML (guia, campo) e a regra violada."; critério 1 (erro de schema com localização) e 2 (regra de contrato identificada).
- spec demo passo 2: "Upload do lote XML TISS 4.03.00 + demonstrativo. Sistema valida contra XSD da ANS e contra regras de contrato, mostra erros se houver."

**Intent**: a faturista envia (ou carrega um exemplo de) lote + demonstrativo e vê, em português, onde está cada erro.

**Scope**: apps/web/src/{demonstrativo.ts,demonstrativo.test.ts,Upload.tsx,App.tsx}; além disso, achados na verificação no navegador: modelos.ts (estado rejeitado_xsd vs ilegivel) + modelos-leitura.test.ts, api.ts (5xx sem JSON => rede) + api-5xx.test.ts. 9 arquivos, ~250 linhas de UI + ~30 de lógica.

**Decisões (minhas)**
- `lerDemonstrativo(texto)` (puro, testado): valida o JSON do demonstrativo no navegador antes de enviar (array de `{guiaNumero, codigoProcedimento, valorPago (inteiro ≥ 0), codigoGlosa?}`), devolve mensagem em português com a posição do item inválido.
- "Carregar exemplo": lista os 4 exemplos de `GET /demo/lotes` como botões; escolher um preenche XML e demonstrativo (mostra o nome) e o usuário clica em "Enviar lote". Os seletores `.xml` e `.json` continuam disponíveis.
- Cores: verde só para aceito; vermelho para erro de schema/ilegível; âmbar para violação de contrato; resto neutro (slate).
- Erro de schema: mostra "linha N" e o **elemento** em destaque (o XML do gerador sai em uma linha, então a linha sozinha não localiza); a mensagem do xmllint fica em fonte monoespaçada.
- Navegação por seções: Upload funcional; Fila, Recurso e Pagamentos aparecem como abas desabilitadas ("em breve") até as T19–T21.
- Acessibilidade: rótulos nos inputs, `role="alert"` no resultado, foco visível, botões reais.
- Verificação visual no navegador embutido (screenshots dos 4 exemplos) registrada no log; sem teste de componente (decisão aprovada).

**Assertions**
- A1: `lerDemonstrativo` aceita array válido (inclusive vazio e sem `codigoGlosa`) e rejeita JSON inválido, não-array, item sem campo, `valorPago` negativo/fracionário/string, com mensagem que cita a posição
- A2 (navegador): exemplo "Erro de schema" mostra faixa vermelha com "linha" e o elemento; "Prazo de envio vencido" mostra faixa âmbar com "Prazo de envio vencido" e "lote inteiro"; "Campo obrigatório ausente" lista guia e campo; "Lote válido" mostra faixa verde com resumo (itens, glosas)
- A3 (navegador): upload por seletor de arquivos (.xml + .json) funciona; "Enviar lote" fica desabilitado sem os dois; falha de rede mostra mensagem em português
- A4: `bun run check` verde (web continua sem importar `packages/core`)
Teste novo falha hoje (módulo inexistente).

**Non-goals**: telas de Fila, Recurso e Pagamentos (T19–T21), animações/polish (T22), teste de componente, upload multipart, drag-and-drop.
