# Contrato T20

**Task**: T20: Web — geração, revisão e aprovação do recurso

**Spec references**
- docs Task 20: "tela que mostra os fatos citados, o texto gerado, e exige aprovação explícita da faturista antes de 'enviar'. Pronto quando: não é possível enviar sem clicar em aprovar. Prova: verificação manual."
- spec demo passo 4: "Abrir um item da fila: ver os fatos citados (guia, regra, cláusula de contrato), o recurso gerado (carta + XML) com cada afirmação ligada a uma fonte. Faturista aprova e 'envia'."
- spec "Geração de recurso": "Cada afirmação do texto gerado deve referenciar pelo menos um fato, regra ou cláusula do conjunto montado pelo domínio"; "Faturista revisa e aprova antes do 'envio' (que é sempre simulado neste MVP)."
- spec critério 6: "Um recurso não pode ser 'enviado' sem aprovação explícita da faturista."

**Intent**: a faturista abre um item da fila, lê o recurso com cada afirmação ligada à sua fonte, aprova e só então envia (simulado).

**Scope**: packages/core/src/contracts/tipos.ts (+`fatos?` em Recurso), packages/core/src/application/{gerar-recurso.ts,recurso-fatos.test.ts}, adapters/fake/llm/{llm-fake.ts,llm-fake-pontuacao.test.ts} (ponto duplicado achado na verificação); apps/web/src/{api.ts (tipo),modelo-recurso.ts,modelo-recurso.test.ts,abrir-recurso.ts,abrir-recurso.test.ts,Recurso.tsx,Fila.tsx,App.tsx} (abrir-recurso: corrige tela presa em "Gerando…" no modo estrito do React). ~15 arquivos; lógica pequena, o resto é UI e testes.

**Decisões (minhas)**
- Para a tela mostrar o texto de cada fonte citada, `Recurso` ganha `fatos?: {tipo, id, descricao}[]`: um retrato dos fatos do domínio no momento da geração (auditável: o que foi mostrado ao LLM). Campo opcional e aditivo; `GET /recursos` já o devolve. Sem endpoint novo.
- Fluxo: botão "Gerar recurso" em cada linha da fila → aba Recurso, que gera o recurso do item (ou abre o existente, se a API devolver `recurso_ja_existe`) e lista os recursos já criados para navegação.
- Detalhe do recurso: fatos citados (com rótulo fato/regra/cláusula), carta, cada afirmação com chips das fontes (descrição vinda dos fatos), XML em seção recolhível.
- Ações: "Aprovar recurso" só em rascunho; "Enviar à operadora (simulado)" só em aprovado, desabilitado com explicação caso contrário (regra no modelo puro e testada). Depois do envio, uma linha com o resultado (pago/negado, valor, taxa); a tela completa de pagamentos é a T21.
- Cores: vermelho/âmbar só para alerta (ex.: fonte sem fato correspondente, erro de API); verde só para estado final positivo.

**Assertions**
- A1 (core): `gerarRecurso` grava `fatos` no recurso e toda fonte citada nas afirmações existe nesses fatos
- A2 (modelo): rascunho => `podeAprovar` true e `podeEnviar` false (com motivo); aprovado => `podeEnviar` true e `podeAprovar` false; respondido => nenhuma ação; fontes resolvem a descrição pelos fatos e fonte sem fato é sinalizada
- A3 (navegador): Fila → "Gerar recurso" abre a aba Recurso com fatos, carta e afirmações ligadas às fontes; "Enviar" está desabilitado em rascunho; depois de "Aprovar", habilita; após enviar mostra o resultado e os botões somem
- A4: `bun run check` verde
Testes novos falham hoje (campo/módulo inexistentes).

**Non-goals**: tela de pagamentos/taxa em detalhe (T21), edição do texto gerado, LLM real, múltiplas aprovações em lote, polish (T22).
