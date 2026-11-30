# Planos de animação — varredura ao importar lote

Auditoria `improve-animations` (foco: `apps/web/src/varredura.ts` e `.lote-faixa` em
`apps/web/src/index.css`), commit 66762a8 + alterações não commitadas.

| # | Plano | Severidade | Status |
| --- | --- | --- | --- |
| 001 | [Deixar a varredura mais lenta e uniforme](001-varredura-mais-lenta.md) | HIGH | DONE |
| 002 | [Alargar a faixa e a crista, na mesma proporção](002-faixa-mais-larga.md) | HIGH | DONE |
| 003 | [Misturar a faixa com a tabela](003-faixa-misturada-a-tabela.md) | HIGH | DONE |
| 004 | [Tirar recálculo de layout e desfoque por célula](004-varredura-sem-travar.md) | MEDIUM | DONE |
| 005 | [Toast "Recurso enviado" no Sonner, com o check entrando depois do cartão](005-toast-enviado-no-sonner.md) | HIGH | DONE |

**Ordem recomendada**: 001 → 002 → 003 → 004. 002 e 003 mexem na mesma altura da faixa (o 003
já inclui o valor do 002; aplicar os dois não conflita). 004 por último, porque a faixa mais
larga do 002 é o que torna o custo relevante.

**Retirado sem plano**: achado 5 (durações e curvas fora dos tokens do projeto). É um efeito
único; manter as constantes locais e comentadas em `varredura.ts` é a escolha certa.


**005** (toast de envio da revisão) é independente dos anteriores.
