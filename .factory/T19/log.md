- Triage GO (spec fixa ordem e dias; apresentacao e decisao minha, registrada). Contrato + testes vermelhos (campo e modulo inexistentes); commit unico no fim.
- Colisao de nome no Windows evitada: logica em modelo-fila.ts (Fila.tsx e a tela).
- Implementado diasRestantes na application (aditivo), modelo-fila.ts, Fila.tsx, aba Fila habilitada.
- Navegador (A3): 69 linhas == ordem do JSON de /fila; 2 operadoras; badges vermelho/ambar/expirado; secao de expirados (22); apos upload do exemplo valido a fila foi de 91 para 108 linhas. Servidores parados.
- Review (1 rodada): A1, A2, A4 PASS, sem bloqueios.

| Assertion | Resultado |
|---|---|
| A1, A2, A4 | PASS |
| A3 (navegador) | PASS |

Open doubts: demo abre com 22 itens expirados (relogio fixo = ultimo envio + 10 dias); score usa toLocaleString pt-BR (depende de ICU, sem teste); em erro de recarga a tabela antiga continua visivel com o alerta; nome da operadora derivado do id (a API nao tem cadastro); sem guarda de resposta atrasada (botao desabilita durante carga).
