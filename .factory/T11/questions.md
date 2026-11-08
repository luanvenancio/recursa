# T11 — perguntas (BLOCKED no triage)

A T11 não cabe no limite da skill (~6 arquivos / ~200 linhas) e tem decisões em aberto. Pelas regras
da factory isso é BLOCKED, não algo para eu espremer. O gerador de docs/data/synthetic.md tem 5 partes:
contratos, lotes XML TISS, erros injetados no XML, demonstrativo, gabarito. Só o XML válido contra o
XSD 4.03.00 já exige montar uma guia inteira (ex.: `ctm_sp-sadtGuia`, com dezenas de campos
obrigatórios no XSD) — é a parte mais pesada.

1. Posso dividir a T11 em sub-tasks? Sugestão (você ajusta `tasks.md` e `docs/tasks/mvp.tasks.md`,
   pois a skill só deixa eu marcar caixas):
   - T11a: RNG com seed + contratos sintéticos + domínio sintético (lotes/guias/itens como
     `Lote`, sem XML) + demonstrativo + gabarito de conciliação.
   - T11b: serializar o `Lote` para XML TISS 4.03.00 válido (1 tipo de guia) e validar no XSD.
   - T11c: erros injetados no XML (schema) e no lote (contrato) + gabarito de validação.
2. Qual tipo de guia o XML do MVP usa? Sugestão: só guia SP/SADT (`guiaSP-SADT` no `loteGuias`),
   a mais simples de gerar com variedade de procedimentos; consultas e internação ficam de fora.
3. Onde mora o gerador: `packages/core/src/synthetic` (a prova da task) importando só domain/contracts,
   sem I/O. Ok? Obs.: a serialização XML é pura (string), mas a validação XSD usa `xmllint-wasm`
   (devDependency da raiz) e fica só em `scripts/` e testes, como no spike da T01.
4. Os erros de schema injetados: sugestão = 3 mutações fixas (remover campo obrigatório, trocar o
   tipo/valor de um campo, versão `Padrao` inválida) escolhidas pela seed. Ok?
