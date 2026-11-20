# Recursa

Recuperação de recebíveis de convênio para clínicas médias. Projeto para o
Hack Brasil 2026, trilha **Pagamentos & finanças**.

## Por que Pagamentos & finanças

Clínicas médias perdem receita recorrente com glosas de convênio — valores
negados ou parcialmente pagos por operadoras de saúde que, na maioria dos
casos, são recuperáveis via recurso administrativo, mas não são recorridos
por falta de tempo e processo da faturista. Recursa prioriza quais glosas
vale a pena recorrer (score composto por valor, chance de êxito e urgência),
monta o recurso citando a fonte de cada afirmação, e cobra uma taxa de êxito
sobre o valor efetivamente recuperado — um modelo de pagamento contingente ao
resultado financeiro da clínica.

## Como rodar

Requer [Bun](https://bun.sh).

```bash
bun install          # instalar dependências
bun run dev:api      # apps/api em watch
bun run dev:web       # apps/web (Vite)
bun run check        # typecheck + lint + fronteiras de camada + testes
```

## Rodar a demo

Em dois terminais: `bun run dev:api` (porta 3000) e `bun run dev:web`
(http://localhost:5173). A API sobe com dados sintéticos já conciliados
(duas operadoras na fila, mais lotes de exemplo na aba Upload).

O botão **Reiniciar demo** no cabeçalho (ou `POST /demo/reset`) devolve fila,
recursos e pagamentos ao estado inicial, para gravar ou ensaiar de novo sem
reiniciar a API. Cada visitante tem a sua demo (cookie `recursa_visitante`):
o que uma pessoa envia ou reinicia não muda a tela das outras. O estado fica
em memória e é descartável; depois de um restart todos recomeçam do início. Na aba Fila, os filtros por operadora mostram quantas glosas e
quanto valor cada uma tem; a posição continua a da fila do domínio.

### O que a API decide (e a tela só mostra)

- `GET /fila` devolve, em cada item, `retornoEsperado` (valor glosado × chance)
  e `recomendacao` (`vale` ou `nao_compensa`), mais um `resumo` da fila ativa:
  quanto vence em 7 dias, os dois grupos e a estimativa de recuperação. O corte
  padrão é R$ 80,00 de retorno esperado, um palpite sem dado brasileiro por
  trás; `GET /fila?corte=5000` muda o corte (em centavos) sem mudar a ordem.
- `GET /recursos/:id/checagens` confere o recurso antes do envio: prazo
  vigente, valor recursado até o glosado, justificativa dentro do limite da
  operadora e sem quebra de linha, guia/item/código iguais aos do
  demonstrativo e, quando o contrato declara, limite de recursos por item.
  Checagem que aplica regra de manual público traz a `fonte`.
- `POST /recursos/:id/enviar` aplica as mesmas checagens: se alguma falha,
  responde 422 `checagem_reprovada` com as falhas e nada é enviado.

### Demo pública (um processo só)

```bash
bun run build        # compila apps/web para apps/web/dist
bun run start        # serve o front e a API em /api (porta $PORT, padrão 3000)
```

O `Dockerfile` da raiz faz os dois passos e sobe na porta 8080. Precisa de um
host com processo sempre ligado (o estado é em memória); função serverless não
serve. `GET /api/health` é a rota para a sonda do host.

Fechamento da demo (precisão e recall contra os erros injetados):

```bash
bun run precisao
```

## Arquitetura

```
apps/web  ----->  apps/api  ----->  packages/core (application)  ----->  packages/core (domain)
                                            |
                                            v
                                     packages/core (ports)
                                            ^
                                            |
                                   adapters (fake | real)
```

- `packages/core` — domínio e aplicação, puro e síncrono no domínio, sem I/O.
- `apps/api` — Hono, validação Zod na borda HTTP.
- `apps/web` — React + Vite + Tailwind + Radix + Motion.

Fronteiras de camada (quem pode importar o quê) são verificadas por
dependency-cruiser em `bun run check`. Detalhes completos em
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Dados sintéticos

Todos os dados usados no desenvolvimento e na demo são 100% sintéticos.
Nenhum dado pessoal real é usado. Ver
[docs/data/synthetic.md](docs/data/synthetic.md).

## Licença

[MIT](LICENSE).
