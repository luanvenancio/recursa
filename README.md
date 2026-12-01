![Recursa: glosa não é perda, é dinheiro esperando alguém recorrer.](docs/assets/readme-banner.png)

# Recursa

**Glosa não é perda. É dinheiro esperando alguém recorrer.**

Recursa ajuda a faturista de uma clínica média a recuperar o que os convênios
deixaram de pagar: mostra quais glosas valem recorrer, escreve o recurso
citando a fonte de cada frase e registra o que voltou. Hack Brasil 2026,
trilha **Pagamentos & finanças**.

**Demo:** [recursa.luanvenancio.com](https://recursa.luanvenancio.com) · [sobre o projeto](https://recursa.luanvenancio.com/sobre)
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

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagramas/camadas-escuro.svg">
  <img alt="Camadas: apps/web fala com apps/api por HTTP; a API chama a aplicação do packages/core, que usa o domínio e os ports; adapters fake e reais implementam os ports e são ligados no wiring da API." src="docs/assets/diagramas/camadas-claro.svg">
</picture>

<details>
<summary>Código Mermaid deste diagrama</summary>

```mermaid
flowchart LR
  web["apps/web<br/>React · Vite"] -->|HTTP| api["apps/api<br/>Hono · Zod na borda"]
  api --> app

  subgraph core["packages/core"]
    app["Aplicação<br/>casos de uso"] --> dom["Domínio<br/>puro · síncrono · Result"]
    app --> ports["Ports<br/>LlmPort · OperadoraPort · PaymentPort<br/>RepositoryPorts · Clock"]
  end

  fake["Adapters fake<br/>template · operadora simulada · memória"] -. implementa .-> ports
  real["Adapters reais<br/>Gemini"] -. implementa .-> ports
  api -. liga no wiring .-> fake
  api -. liga no wiring .-> real
```

</details>

O caminho de um recurso, do clique à aprovação, mostra onde o LLM entra e onde
ele não tem voz:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagramas/recurso-escuro.svg">
  <img alt="Fluxo do recurso: a aplicação pede ao domínio os fatos citáveis, o LLM só redige, a saída passa por Zod e pela checagem de fontes, e o envio roda as checagens do domínio." src="docs/assets/diagramas/recurso-claro.svg">
</picture>

<details>
<summary>Código Mermaid deste diagrama</summary>

```mermaid
sequenceDiagram
  actor F as Faturista
  participant API as apps/api
  participant App as gerarRecurso
  participant Dom as Domínio
  participant LLM as LlmPort

  F->>API: abrir a glosa
  API->>App: gerarRecurso(itemId)
  App->>Dom: validarContrato + montarFatos
  Dom-->>App: fatos citáveis (guia, regra, cláusula)
  App->>LLM: redigir com estes fatos
  LLM-->>App: texto + citações
  App->>App: Zod + toda fonte existe + toda referência é um fato
  alt saída inválida ou fonte inventada
    App-->>API: erro, nenhum recurso criado
  else válida
    App-->>API: rascunho com as fontes
  end
  F->>API: aprovar e enviar
  API->>Dom: checagens (prazo, valor, limites)
  Dom-->>API: aprovado, ou 422 sem envio
```

</details>

| Camada | Onde | O que pode |
|---|---|---|
| Domínio | `packages/core/src/domain` | Regras puras e síncronas: sem I/O, sem `async`, sem `throw` para erro esperado (`Result` com `_tag`). Testável sem mock. |
| Aplicação | `packages/core/src/application` | Casos de uso: ordena domínio e ports, sem regra de negócio própria. |
| Ports | `packages/core/src/ports` | `LlmPort`, `OperadoraPort`, `PaymentPort`, `RepositoryPorts`, `Clock`. Só tipos e contratos. |
| Adapters | `packages/core/src/adapters/{fake,real}` | Fake primeiro para toda integração; real quando o fluxo fake está verde (hoje: Gemini no `LlmPort`). |
| API | `apps/api` | Hono, Zod na borda HTTP, wiring dos adapters. Sem regra de negócio. |
| Web | `apps/web` | React, Vite, Tailwind, Radix e Motion. Só fala com a API por HTTP. |

Essas fronteiras não são convenção: o
[dependency-cruiser](.dependency-cruiser.cjs) falha o build se o domínio
importar a aplicação, se a aplicação importar um adapter ou se o web importar o
core. Ligar uma operadora nova é escrever um adapter de `OperadoraPort`, sem
mudar domínio nem tela. Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Garantias técnicas (e onde conferir)

**O LLM não inventa fato.** O domínio monta os fatos citáveis antes de chamar o
modelo ([`montar-fatos.ts`](packages/core/src/domain/fatos-recurso/montar-fatos.ts));
o modelo só redige. A saída passa por três barreiras em
[`gerar-recurso.ts`](packages/core/src/application/gerar-recurso.ts): schema
Zod ([`contracts/llm.ts`](packages/core/src/contracts/llm.ts)), toda afirmação
precisa citar uma fonte que existe, e toda referência no texto precisa apontar
para um fato montado pelo domínio. Se falhar, o recurso não é criado
(`saida_llm_invalida` ou `fonte_inexistente`). Sem chave, ou se o Gemini cair, o
adapter usa o template determinístico: a demo nunca depende da rede.

**O padrão oficial, de verdade.** O lote TISS é validado contra o XSD 4.03.00 da
ANS com `xmllint-wasm`, dentro do Bun, e lido com `fast-xml-parser`. O primeiro
passo do projeto foi um spike para provar isso
([`scripts/spike-xsd.ts`](scripts/spike-xsd.ts)); os erros de XSD têm teste
próprio ([`scripts/erros-xsd.test.ts`](scripts/erros-xsd.test.ts)).

**Nada sai sem passar pelas regras.** O envio roda as checagens do domínio
([`checagens.ts`](packages/core/src/domain/checagens/checagens.ts)): prazo,
valor, limite de caracteres da operadora, identificadores do demonstrativo.
Falhou, a API responde 422 e nada é enviado. Regra tirada de manual público
traz a fonte.

**Dinheiro em centavos inteiros.** Todo valor monetário do contrato de dados é
um inteiro em centavos. A taxa de êxito vem do contrato clínica × operadora,
não de uma constante.

**Testes que procuram o erro.** 315 testes em 70 arquivos (`bun test`), incluindo
[testes de propriedade](packages/core/src/propriedades.test.ts) com fast-check:
mil entradas geradas por invariante (conciliação, dinheiro, citação), com seed
fixa para a falha ser reproduzível. `bun run precisao` mede precisão e recall
contra os erros injetados de propósito nos dados sintéticos.

**Uma porta só para o código entrar.** `bun run check` roda typecheck estrito,
lint (Biome), fronteiras de camada e testes. Roda no pre-commit (lefthook) e no
CI de todo PR ([`check.yml`](.github/workflows/check.yml)).

**Demo isolada por visitante.** Cada navegador tem o seu estado (cookie), então
duas pessoas avaliando ao mesmo tempo não interferem uma na outra.

## Mapa para ler o código

1. [docs/spec/mvp.spec.md](docs/spec/mvp.spec.md): objetivo, roteiro de demo e
   critérios de aceite.
2. [packages/core/src/domain](packages/core/src/domain): uma pasta por regra
   (`conciliacao`, `fila`, `fatos-recurso`, `justificativa`, `checagens`,
   `lote-xml`, `validacao-contrato`), cada arquivo com o seu teste ao lado.
3. [packages/core/src/application](packages/core/src/application): o fluxo
   inteiro em casos de uso (`receber-lote`, `conciliar-lote`, `montar-fila`,
   `gerar-recurso`, `aprovar-enviar`, `listar-pagamentos`).
4. [apps/api/src/app.ts](apps/api/src/app.ts) e
   [wiring.ts](apps/api/src/wiring.ts): as rotas e onde cada adapter é ligado.
5. [docs/tasks/mvp.tasks.md](docs/tasks/mvp.tasks.md): as tasks em ordem, cada
   uma com critério de pronto e o comando que prova.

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
