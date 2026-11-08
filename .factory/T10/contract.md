# Contrato T10

**Task**: T10: Adapter fake — PaymentPort + RepositoryPorts + Clock em memória

**Spec references**
- docs Task 10: "adapters em memória. PaymentPort fake registra taxa de êxito usando a taxa do contrato clínica-operadora. RepositoryPorts fake tem seed sintético (reusa gerador de docs/data/synthetic.md). Pronto quando: taxaRegistrada == valorPago * taxaDoContrato. Prova: bun test packages/core/src/adapters/fake"
- spec critério 7: "o valor da taxa de êxito registrado é igual a valorPago × taxaDoContrato, usando a taxa do contrato clínica-operadora correspondente, não uma constante global."
- ARCHITECTURE: Clock "fake controlável nos testes".

**Intent**: três fakes em memória, determinísticos.

**Scope**: adapters/fake/{payment-fake.ts,repositorios-fake.ts,clock-fake.ts,fake.test.ts}. Máx 4 arquivos, ~200 linhas.

**Decisões (minhas)**
- O gerador de dados sintéticos é a T11 (posterior): o repositório fake recebe uma `semente` opcional (dados iniciais), vazia por padrão; a ligação com o gerador fica para a T11/T13.
- taxaRegistrada = Math.round(valorPago × taxaExito) (centavos inteiros, arredonda meio para cima); entrada inválida (valorPago<0, taxa fora de [0,1], não finitos) rejeita a Promise com Error.
- PaymentPort fake é sem estado (só calcula); persistir o registro é papel de `pagamentos.salvar` (evita registrar duas vezes).
- Repositórios guardam cópias (structuredClone) para não vazar referências; buscas ausentes => null; `glosas.salvar` substitui as glosas do lote; `historico` lê da semente (padrão {0,0} / 0).
- Clock fake: `criarClockFake(inicial)` com `avancarDias(n)` e `definir(iso)`; `hoje()` = parte de data do instante.

**Assertions**
- A1: taxaRegistrada == valorPago × taxa do contrato (casos exatos, taxas diferentes por contrato) e arredondamento correto em caso quebrado; entrada inválida rejeita
- A2: repositórios: salvar/buscar/listar de lotes e recursos, contratos por (clínica,operadora), glosas por lote e por item, pagamentos; ausente => null; mutação do objeto original não altera o armazenado
- A3: semente alimenta lotes/contratos/histórico/reincidências
- A4: Clock: hoje/agora, avancarDias, definir; determinístico
- A5: `bun run check` verde
Teste novo falha hoje (módulos inexistentes).

**Non-goals**: gerador sintético (T11), Postgres, AbacatePay, application.
