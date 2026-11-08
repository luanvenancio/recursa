# T13 — perguntas (BLOCKED no triage)

A T13 cobre 5 fluxos (validar lote, conciliar, montar fila, gerar recurso, aprovar+enviar+registrar
pagamento) mais o wiring de erros de port. Pelo tamanho (>6 arquivos / >200 linhas com testes) a
regra da factory manda BLOCKED. Além disso há lacunas de modelo que a T07 deixou abertas e que
mudam `contracts`:

1. Divisão sugerida (você ajusta tasks.md e docs/tasks/mvp.tasks.md, como na T11):
   - T13a: casos de uso `validarLote` (XSD fica fora do core: a application recebe um
     `ValidadorXsd` injetado, ver pergunta 4) e `conciliarLote` (persiste glosas).
   - T13b: caso de uso `montarFilaRecurso` (lê glosas, contrato, histórico e reincidências; usa
     o score da T04; retorna ativa + expirados).
   - T13c: caso de uso `gerarRecurso` (monta fatos T06, chama LlmPort, valida com Zod, grava
     rascunho).
   - T13d: casos `aprovarRecurso` e `enviarRecurso` (envio só se aprovado — critério 6; chama
     OperadoraPort e PaymentPort e persiste uma única vez — critério 7).
2. Resultado do recurso: `Recurso` não guarda pago/negado nem valor pago, e `StatusRecurso` é só
   rascunho/aprovado/enviado. Sugestão: acrescentar a `Recurso` os campos opcionais
   `resultado?: "pago" | "negado"`, `valorPago?: Centavos` e `status` ganha `"respondido"`; o
   histórico/fila usa isso. Ok? (Isso altera `contracts/tipos.ts`, só com campos opcionais.)
3. Histórico e reincidência: hoje só leitura (semente). Sugestão: derivar da lista de recursos
   respondidos no repositório (histórico = recursos/êxitos por clínica-operadora; reincidência =
   outros recursos do mesmo código antes deste). Assim não precisa de escrita nova nos ports.
   Ok, ou prefere métodos de escrita explícitos?
4. XSD na application: o core não pode importar `xmllint-wasm`. Sugestão: novo port
   `ValidadorXmlPort { validar(xml): Promise<{valid, erros[]}> }` com fake que usa regra simples
   e adapter real em `scripts/`/api (wrapper do spike). Ok? (Alternativa: `validarLote` só roda a
   regra de contrato e o XSD fica na camada HTTP da T17.)
5. Taxa duplicada: sugestão = `enviarRecurso` chama `PaymentPort.registrarTaxaExito` e persiste o
   retorno com `pagamentos.salvar` (o port em si não persiste). Ok?
