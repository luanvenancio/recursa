# Contrato T03

**Task**: T03: Domain — conciliação faturado × glosado (4 categorias)

**Spec references**
- "Casar cada item faturado do lote com o item correspondente no demonstrativo de análise de conta da operadora."
- "Classificar cada item como: pago integral, pago parcial (com glosa), glosado integral, não encontrado no demonstrativo." / "Registrar o motivo de glosa (código ANS) de cada item glosado."
- Critério 3: "a conciliação classifica 100% dos itens em uma das 4 categorias" com 2-3 operadoras.
- Task 03: função pura, Result com `_tag`, sem I/O; prova `bun test packages/core/src/domain/conciliacao`.

**Intent**: função pura `conciliar(lote, demonstrativo)` que classifica cada item faturado.

**Scope**: contracts/tipos.ts (+ItemDemonstrativo), domain/result.ts, domain/conciliacao/{conciliar.ts,conciliar.test.ts}. Máx 5 arquivos, ~150 linhas.

**Decisões (derivadas)**: chave de casamento = guiaNumero + codigoProcedimento; Result `{_tag:"ok",valor}|{_tag:"erro",erro}`; erro quando chave duplicada (faturado ou demonstrativo) ou glosa sem código ANS; valores em centavos; valorGlosado = valorFaturado − valorPago.

**Assertions**
- A1: pago integral (valorPago ≥ faturado) / A2: pago parcial / A3: glosado integral (valorPago 0) / A4: não encontrado
- A5: com 3 operadoras (3 lotes) cada item recebe exatamente 1 das 4 categorias, mesma contagem de entrada e saída
- A6: glosado/parcial sem código ANS => `_tag:"erro"`; chave duplicada => erro; glosado carrega codigoGlosa
- A7: `bun run check` verde
Testes novos falham hoje (módulo inexistente).

**Non-goals**: score, fila, validação de contrato, parsing de XML/demonstrativo, persistência.
