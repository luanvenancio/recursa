- Triage GO (T13 dividida). Contrato + testes vermelhos (modulos inexistentes); commit unico no fim.
- Implementado domain/fila/prazo.ts, application/montar-fila.ts, Recurso.resultado/valorPago + status "respondido".
- Review (1 rodada): A1-A6 PASS. Aplicado: derivacao de historico/reincidencia movida para domain/fila/historico.ts (+teste); mapa duplicado e cast inseguro removidos; testes de recurso negado e rascunho adicionados.

| Assertion | Resultado |
|---|---|
| A1-A6 | PASS |

Open doubts: data-base do prazo = dataEnvio do lote (modelo nao tem data do demonstrativo); itemId assumido unico globalmente; "glosa com recurso sai da fila" ainda vive na application (decisao de fluxo); se T13d gravar a semente de historico a partir dos mesmos recursos, haveria contagem dupla.
