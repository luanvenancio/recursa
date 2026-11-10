- Triage GO (fluxo proposto no fim da T19 e aceito pelo usuario ao pedir a T20). Contrato + testes vermelhos (campo e modulos inexistentes); commit unico no fim.
- Implementado: Recurso.fatos? (retrato dos fatos na geracao), modelo-recurso.ts, abrir-recurso.ts, Recurso.tsx, botao "Gerar recurso" na Fila, aba Recurso.
- Navegador: fluxo Fila -> Gerar recurso -> fatos/carta/fontes -> Enviar bloqueado em rascunho -> Aprovar -> Enviar -> resposta; item sai da fila; lista de recursos.
- Achados na verificacao, corrigidos com teste: (1) tela presa em "Gerando..." no modo estrito do React (guarda com ref) -> logica extraida para abrir-recurso.ts, tolera recurso_ja_existe; (2) ponto duplicado na carta ("demonstrativo..") -> llm-fake. (3) o `bun --watch` da API nao recarrega mudancas do pacote core: reiniciar a API apos alterar o core.
- Review (1 rodada): A1, A2, A4 PASS; nenhum caminho de envio sem aprovacao (UI e API).

| Assertion | Resultado |
|---|---|
| A1, A2, A4 | PASS |
| A3 (navegador) | PASS |

Open doubts: se a geracao falha, a lista ja carregada e descartada e so o erro aparece; `selecionado` nao e limpo quando itemInicial e null; para recurso negado a tela mostra "Taxa cobrada R$ 0,00 (21% do valor pago)" - a T21 deve refinar; tipo FatoRecurso espelhado a mao no web.
