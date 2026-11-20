# Problema foco da interface (decisão de 2026-11-15)

Resultado de uma conversa entre o usuário e o Claude, a partir de
`docs/research/dor-do-faturista.md`, da spec e do protótipo em `apps/web/src/lab/`.
Alimenta a próxima etapa: gerar várias versões de cada componente no /lab.
Nenhum código de produto foi alterado.

## Problema escolhido (uma frase)

A faturista de clínica média não sabe quais glosas valem recorrer nem até quando;
a Recursa mostra o dinheiro com prazo correndo, separa o que compensa do que não
compensa, e só deixa o recurso sair depois de checagens reais e da aprovação dela.

## Para quem

- **Faturista (usuária):** trabalha a tabela, abre a glosa, aprova o recurso.
- **Quem aprova a compra (dono ou gestor da clínica):** quer ver quanto voltou,
  quanto custou de taxa e quanto fica para a clínica. "Só paga se recuperar"
  precisa estar visível na tela, não só na fala do vídeo.
- **Modelo:** potencializador do trabalho da faturista, cobrança só pelo êxito.
  Serviço gerenciado (a Recursa operando pela clínica) fica como evolução,
  citado uma vez, sem virar tela.

## Por que esse e não os outros

- **Decidir o que recorrer, com prazo.** É a história que o júri, que não é
  faturista, entende em poucos segundos. Evidência indireta: prazo por contrato
  é fato (30 ou 60 dias nos exemplos); o ganho de "não recorrer" é inferência.
- **Formato/XML do recurso.** É a dor mais bem sustentada (uma operadora, manual
  do Plan-Assiste MPU), mas entra como prova de que funciona, dentro da gaveta,
  e não como herói da tela.
- **Segurança/confiança no envio.** Quase sem evidência. Fora do pitch.
- **Checagem de fatos.** Reformulada como "validar antes de enviar".
- **Redação da carta.** Parte menor do trabalho; a justificativa na operadora
  lida é limitada a 500 caracteres.

## O que a interface precisa mostrar ou permitir

1. **Título:** "R$ X em glosas vencem em N dias" (fato do contrato), com a
   estimativa de recuperação logo abaixo, rotulada como estimativa.
2. **Tabela agrupada por recomendação:** "Vale recorrer (n · R$)" e "Não compensa
   (n · R$)", com prazo em destaque, chance como indicador e filtro por operadora.
   A faturista pode "recorrer mesmo assim".
3. **Regra do corte visível e ajustável.** O limite é palpite nosso, sem dado
   brasileiro por trás.
4. **Gaveta do recurso:** fatos com fonte e lista de checagens reais do recurso
   (prazo vigente, valor recursado ≤ glosado, justificativa ≤ 500 caracteres,
   chaves da guia e do item presentes no demonstrativo, limite de recursos do
   contrato), depois aprovar e enviar.
5. **Resultado:** operadora responde, taxa só sobre o valor pago, quanto fica para
   a clínica.
6. **Vídeo (3 min):**

   | Tempo | Cena |
   |---|---|
   | 0:00 a 0:20 | Título do dinheiro: "R$ 12 mil vencem em 7 dias" |
   | 0:20 a 0:35 | Upload comprimido: lote com erro rejeitado pelo XSD, com localização |
   | 0:35 a 1:20 | Tabela agrupada: "vale recorrer" e "não compensa" |
   | 1:20 a 2:20 | Gaveta: fatos citados, checagens do recurso, aprovar e enviar |
   | 2:20 a 2:50 | Operadora responde; taxa só sobre o pago; "fica para a clínica" |
   | 2:50 a 3:00 | Precisão e recall das regras |

## Dependências de domínio novas (não existem hoje)

- **Checagens do recurso.** Hoje o XML do recurso é só `z.string().min(1)` vindo do
  `LlmPort` (`packages/core/src/contracts/llm.ts`); a validação existente (XSD e
  contrato) é do lote, no upload.
- **Classificação "vale recorrer / não compensa"** com regra visível.
- **Agregados do título** (soma com prazo curto, estimativa).
- **Plano B** se faltar tempo: sem checagens do recurso, o vídeo abre pela fila e
  pelo prazo, sem prometer validação de recurso.

## O que fica de fora

- Glosa técnica e julgamento clínico; integração real com portal; envio real;
  multiusuário.
- Serviço gerenciado (analistas operando pela clínica).
- Prevenção antes do faturamento (onde Revena, Rivio e Skedia competem).
- Quadro por prazo e modo de triagem uma a uma. Foram esboçados na conversa e
  descartados por ora; a triagem pode voltar como modo opcional dentro da tabela.

## Componentes ou telas a testar com várias versões no /lab

1. **Topo da tela.**
   Pergunta: o número que abre faz agir e continua honesto?
   Versões: só prazo; prazo mais estimativa; com a faixa de resultado para o gestor.
2. **Tabela agrupada de glosas.**
   Pergunta: dá para ler a separação "vale / não compensa" e o prazo em 5 segundos
   sem clicar?
   Versões: prazo em cor vs coluna; chance como barra vs rótulo vs retorno esperado
   em R$; grupos recolhíveis vs divisória.
3. **Gaveta com checagens.**
   Pergunta: a faturista confia o bastante para aprovar?
   Versões: checklist antes dos fatos; resumo "13 de 13" recolhido; caso com falha
   que bloqueia o botão e diz como corrigir.
4. **Resultado e taxa.**
   Pergunta: quem aprova a compra entende em 5 segundos quanto voltou, quanto
   custou e quanto fica?
   Versões: faixa no topo; painel separado; linha na lista de respostas.

## O que ainda é suposição

- Não há entrevista com faturista, e o usuário desta conversa não é faturista.
- A evidência do XML vem de uma operadora; ERPs maduros já geram XML.
- Taxa de êxito de recurso (22% a 59%) e o ponto de corte de "não compensa" não têm
  dado brasileiro confiável.
- Preço só por êxito exige saber o que foi pago. No MVP o `OperadoraPort` simulado
  responde na hora; num produto real isso é um furo de modelo (ler o demonstrativo
  de pagamento ou depender da clínica informar).
- Versão TISS exigida hoje (4.03.00 vs 4.02.00) não confirmada.
- Se a faturista prefere aprovar por item ou em lote (a spec deixa em aberto).

## Inspirações visuais citadas

- Attio (attio.com): só a página de marketing foi vista; a referência é de
  reputação (visões em tabela com filtros e agrupamentos).
- Gr8r Studio (gr8r-taskmanagement.vercel.app): tabela densa com barra
  Filter / Sort / Group e cabeçalhos de grupo com contagem. Serviu de base para a
  tabela agrupada por recomendação.
