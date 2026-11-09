# Contrato T19

**Task**: T19: Web — fila de recurso

**Spec references**
- docs Task 19: "tela da fila ordenada por score, com indicação visual de urgência (dias até o prazo). Pronto quando: ordem da UI bate com a ordem do domain. Prova: verificação manual + `bun test apps/web` (se houver teste de componente)."
- spec "Fila de recurso": "Ordenar itens glosados por `valor glosado × chance de êxito × urgência (dias até o prazo de recurso)`."; "depois do prazo, o item sai da fila ativa e é marcado como expirado."
- spec demo passo 3: "Mostrar a fila de recurso ordenada por valor × chance × dias até o prazo, com pelo menos 2 operadoras diferentes na fila."
- spec critério 4: ordem estável e reprodutível.

**Intent**: a faturista vê a fila priorizada, com valor, chance e quantos dias restam, e os itens expirados à parte.

**Scope**: packages/core/src/application/montar-fila.ts (+`diasRestantes` no item) e novo teste; apps/web/src/{api.ts (tipo),modelo-fila.ts,modelo-fila.test.ts,Fila.tsx,App.tsx}. ~8 arquivos, ~250 linhas (UI verbosa).

**Decisões (minhas)**
- A API não devolvia os dias restantes (só a urgência numérica): `ItemFilaRecurso` ganha `diasRestantes` (calculado no domínio pela application, já existia internamente). Alteração aditiva.
- `modeloFila` (puro, testado) preserva a ordem recebida (a UI não reordena: "ordem da UI = ordem do domain"), numera posições 1..n e formata: valor "R$ 1.234,56", chance "62%", urgência com nível e rótulo ("vence hoje", "vence em 3 dias", "prazo vencido há 2 dias"). Níveis: ≤ 7 dias alta (vermelho), ≤ 20 média (âmbar), senão baixa (neutro); expirados à parte.
- Nome da operadora: derivado do id do gerador (`op-alfa` → "Operadora Alfa"); a API não tem cadastro de nomes.
- A tela carrega ao abrir a aba, tem botão "Atualizar", estados de carregando/erro/vazio. Sem ações por linha (gerar recurso é a T20).
- Colunas: posição, operadora, guia, motivo (código ANS), valor glosado, chance, urgência, score.

**Assertions**
- A1 (core): `diasRestantes` em cada item = prazo do contrato − dias desde o envio do lote; ativos ≥ 0, expirados < 0 (após avançar o relógio)
- A2 (modelo): ordem e posições preservadas; formatação de reais, chance e dias; níveis de urgência por faixa; expirados com rótulo "prazo vencido há N dias"
- A3 (navegador): a ordem das linhas na tela == ordem do JSON de `GET /fila`; ≥ 2 operadoras; badge de urgência visível; após carregar o exemplo válido na aba Upload, a fila ganha itens
- A4: `bun run check` verde
Testes novos falham hoje (campo/módulos inexistentes).

**Non-goals**: gerar/aprovar/enviar recurso (T20–T21), reordenação ou filtros, paginação, polish (T22).
