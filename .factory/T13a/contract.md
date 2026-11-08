# Contrato T13a

**Task**: T13a: Application — validarLote (contrato + ValidadorXmlPort) e conciliarLote

**Spec references**
- docs Task 13a (editada com a aprovação do usuário): `validarLote` roda o XSD pelo novo port `ValidadorXmlPort` e as regras de contrato (T05); `conciliarLote` concilia (T03) e persiste as glosas. "testáveis só com adapters fake, sem regra de negócio nova fora do domain; erros de port viram Result com _tag."
- ARCHITECTURE: application "orquestra domain + ports ... só sequenciamento e tradução de erro de port para Result"; fluxo: "Upload ... valida XSD → valida regras de contrato → persiste. Conciliação: casa guia faturada com item glosado."
- spec: "Reportar cada violação com localização ... e a regra violada"; critérios 1 e 2.

**Intent**: dois casos de uso puros de orquestração.

**Scope**: ports/index.ts (+ValidadorXmlPort), adapters/fake/validador-xml-fake.ts, application/{erros.ts,validar-lote.ts,conciliar-lote.ts,index.ts,lote.test.ts}, domain/conciliacao/derivar-glosas.ts(+teste). Máx 9 arquivos, ~200 linhas.

**Decisões (minhas)**
- Lote só é persistido se aceito (XSD válido E zero violações de contrato).
- Glosas persistidas = itens `pago_parcial` e `glosado_integral` (`{itemId, guiaNumero, codigoGlosa, valorGlosado}`); `nao_encontrado` não vira glosa.
- Erros: `contrato_nao_encontrado`, `lote_nao_encontrado`, `falha_port` (exceção de port capturada), `dominio` (erro de validarContrato/conciliar).
- Fake do ValidadorXmlPort: aceita tudo por padrão; recebe uma função opcional que devolve erros.
- Regra "quais itens viram Glosa" fica no domínio (`derivarGlosas`), não na application.
- Testes dos casos de uso ficam em `application/` (o depcruise exclui `.test.ts`; uma 1ª versão colocou em `integracao/` por engano de premissa e foi corrigida após o review).

**Assertions**
- A1: lote válido (XSD ok, sem violações) => aceito, persistido
- A2: XSD inválido => não aceito, erros do validador no resultado, lote não persistido
- A3: violação de contrato (lote do gerador T11c) => não aceito, violações == rótulo, não persistido
- A4: contrato inexistente => erro `contrato_nao_encontrado`; exceção do port => `falha_port`
- A5: `conciliarLote` classifica e persiste glosas (== gabarito do gerador); lote inexistente => `lote_nao_encontrado`; erro de domínio (glosa sem código) => `dominio`
- A6: `bun run check` verde
Testes novos falham hoje (módulos inexistentes).

**Non-goals**: fila, recurso, envio (T13b-d), HTTP, XSD real no core.
