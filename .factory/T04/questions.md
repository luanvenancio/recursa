# T04 — perguntas (BLOCKED no triage)

O spec fixa a forma `valor glosado × chance × urgência` e a chance composta (motivo + histórico
clínica-operadora + reincidência), mas não os números, e a urgência é ambígua. Sem isso não há
teste que prove o comportamento sem eu inventar regra de negócio.

1. Direção da urgência: o spec diz "Urgência cai a zero (ou prioridade máxima) perto do prazo".
   São opostos. Qual vale? Sugestão: urgência cresce de ~0 (muito prazo) a 1 (último dia);
   depois do prazo o item é `expirado` e sai da fila ativa. Confirma, ou prefere outra curva
   (linear, degraus)?
2. Chance de êxito: como combinar os 3 fatores? Sugestão: produto de três fatores em [0,1]:
   base por código de glosa (tabela pequena e documentada), fator do histórico (taxa de êxito
   passada clínica×operadora) e penalidade por reincidência (ex.: ×0,8 por recorrência, piso 0,3).
   Posso usar essa proposta e documentá-la no código? Quais códigos ANS entram na tabela base?
3. De onde vêm histórico e reincidência na entrada da função (campos de entrada)? Sugestão: a
   função recebe `historico: { recursos, exitos }` por clínica×operadora e `reincidencias:
   number` já contados. Ok?
4. Desempate: sugestão `itemId` ascendente quando o score empata. Ok?
