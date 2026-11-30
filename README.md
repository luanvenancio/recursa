# Recursa

**Glosa não é perda. É dinheiro esperando alguém recorrer.**

Recursa ajuda a faturista de uma clínica média a recuperar o que os convênios
deixaram de pagar: mostra quais glosas valem recorrer, escreve o recurso
citando a fonte de cada frase e registra o que voltou. Hack Brasil 2026,
trilha **Pagamentos & finanças**.

**Demo:** [recursa-production.up.railway.app](https://recursa-production.up.railway.app)
· dados 100% sintéticos · cada visitante tem a sua própria demo.

## O problema

Em 2024, R$ 5,8 bilhões ficaram retidos em glosas nos 85 hospitais da Anahp, e
mais de dois terços dessas glosas não se sustentam quando alguém contesta. Na
clínica média, a faturista não tem tempo de montar cada recurso, o prazo vence
e o dinheiro não volta. O problema não é a glosa ser justa: é ninguém ter tempo
de contestar.

## Como funciona

1. **Importar o lote.** O XML TISS do mês é validado contra o XSD oficial da
   ANS (4.03.00) e conciliado com o demonstrativo da operadora.
2. **Priorizar.** A fila não ordena pelo valor, e sim pelo retorno esperado:
   motivo da glosa, histórico da clínica com aquela operadora e reincidência.
   O que vence primeiro aparece primeiro, e o que não compensa recorrer fica
   marcado.
3. **Recorrer.** O recurso já vem escrito. Cada afirmação cita de onde veio: a
   cláusula do contrato, a regra da TISS ou o dado da guia. Antes do envio, o
   sistema confere prazo, valores e limites da operadora, e nada sai sem a
   faturista aprovar.
4. **Receber.** A resposta da operadora cai no extrato de Pagamentos:
   quanto voltou, a taxa de êxito e quanto ficou para a clínica.

**A IA escreve. As regras decidem.** O modelo de linguagem só redige o texto;
o domínio decide o que é fato, o que é regra e qual cláusula pode ser citada.
Toda resposta do modelo passa por validação (Zod) antes de entrar no sistema.

### Por que Pagamentos & finanças

O Recursa transforma um recebível parado (a glosa) em caixa, e cobra uma taxa
de êxito sobre o valor efetivamente recuperado: um pagamento contingente ao
resultado financeiro da clínica. A taxa é configurável por contrato
(clínica × operadora).

## Rodar localmente

Requer [Bun](https://bun.sh).

```bash
bun install
bun run dev:api      # API em http://localhost:3000
bun run dev:web      # app em http://localhost:5173
```

A API já sobe com uma clínica, operadoras sintéticas e glosas na fila. Os
lotes de exemplo ficam em **Importar lote → Carregar exemplo**.
`POST /demo/reset` (`/api/demo/reset` na demo pública) devolve fila, recursos e
pagamentos ao estado inicial. O estado fica em memória.

```bash
bun run check        # typecheck, lint, fronteiras de camada e testes
bun run precisao     # precisão e recall contra os erros injetados nos dados
```

### Um processo só (como na demo pública)

```bash
bun run build        # compila apps/web para apps/web/dist
bun run start        # serve o app e a API em /api (porta $PORT, padrão 3000)
```

O `Dockerfile` da raiz faz os dois passos e sobe na porta 8080; o
`railway.json` pede uma réplica sempre ligada, com sonda em `/api/health`.
Como o estado é em memória, função serverless não serve.

## O que a API decide (e a tela só mostra)

- `GET /fila`: cada glosa traz o `retornoEsperado` (valor glosado × chance) e a
  `recomendacao` (`vale` ou `nao_compensa`), mais um `resumo` da fila. O corte
  padrão é R$ 80,00 de retorno esperado; `GET /fila?corte=5000` muda o corte
  (em centavos) sem mudar a ordem.
- `GET /recursos/:id/checagens`: confere prazo, valor recursado até o glosado,
  limite de caracteres da operadora, guia/item/código iguais aos do
  demonstrativo e, quando o contrato declara, o limite de recursos por item.
  Checagem que aplica regra de manual público traz a `fonte`.
- `POST /recursos/:id/enviar`: aplica as mesmas checagens. Se alguma falha,
  responde 422 `checagem_reprovada` e nada é enviado.

## Arquitetura

```
apps/web  ──►  apps/api  ──►  packages/core (aplicação)  ──►  packages/core (domínio)
                                      │
                                      ▼
                               ports  ◄──  adapters (fake | real)
```

- `packages/core`: domínio e aplicação. Domínio puro e síncrono, sem I/O, erros
  esperados como `Result`.
- `apps/api`: Hono, com validação Zod na borda HTTP.
- `apps/web`: React, Vite, Tailwind, Radix e Motion.
- Toda integração externa (LLM, operadora, pagamento, repositórios, relógio) é
  um port com adapter fake primeiro. Ligar uma operadora nova é escrever um
  conector, não mudar o sistema.

As fronteiras de camada são verificadas pelo dependency-cruiser em
`bun run check`. Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md);
critérios de aceite em [docs/spec/mvp.spec.md](docs/spec/mvp.spec.md).

## Fora do escopo

Glosa técnica e julgamento clínico, integração real com portal de operadora,
envio real de recurso e login multiusuário. Na demo, a resposta da operadora é
simulada.

## Dados sintéticos

Todos os dados do desenvolvimento e da demo são sintéticos; nenhum dado pessoal
real é usado. O gerador e os erros injetados estão em
[docs/data/synthetic.md](docs/data/synthetic.md).

## Licença

[MIT](LICENSE).
