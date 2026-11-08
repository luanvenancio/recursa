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
