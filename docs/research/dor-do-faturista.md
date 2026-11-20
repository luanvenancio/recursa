# Dor do faturista, concorrentes e modelo de negócio (pesquisa)

Pesquisa feita em 2026-11-12, somente leitura na web. Nenhum código tocado.
Dados do projeto 100% sintéticos; aqui só há fontes públicas.

Convenção de confiança usada ao longo do texto:

- **[REG]** regulador ou documento de operadora que cita a regra da ANS.
- **[ASSOC]** associação de hospitais (parte interessada).
- **[ACAD]** artigo acadêmico.
- **[NOTÍCIA]** jornalismo (mesmo quando repete fala de fundador).
- **[FORNECEDOR]** marketing ou número da própria empresa. Não verificado.
- **[USUÁRIO]** reclamação de usuário real.

## Resumo (10 linhas)

1. Dor mais bem documentada: **encanamento, não redação.** Operadoras exigem XML TISS "Recurso de Glosa" gerado pelo sistema do prestador, com chaves que têm de bater com o demonstrativo, hash, limite de recursos e justificativa de 500 caracteres. Erros de importação são frequentes o bastante para a operadora publicar guia de erros.
2. Dado mais forte sobre "o que recorrer": em um estudo acadêmico (1 hospital, 1 operadora, 2013), 91% das glosas eram administrativas, 75% evitáveis, e só ~22% do valor recursado foi acatado. Fraco por ser antigo e de um caso só.
3. Concorrentes brasileiros que levantaram dinheiro (Revena, Rivio, Skedia) vendem **prevenção antes do envio** para hospitais; nenhuma matéria lida descreve recurso automatizado. Para clínica média, o espaço de recurso é menos disputado.
4. Reclamações reais achadas são sobre **TISS/guias/relatórios** (Shosp, Feegow) e suporte. **Não achei** reclamação sobre falta de apoio na redação do recurso, nem sobre IA inventando fato, nem sobre segurança no envio.
5. Hipóteses: **(b) formato/portal é a mais sustentada**; (c) checagem de fatos é a segunda, reformulada como "validar antes de enviar"; (a) segurança/confiança tem evidência quase nula.
6. Sacada provável: o valor está em **decidir o que recorrer e quando** (prazo por contrato varia 30/60 dias e a ANS deixa isso ao contrato) mais **validar antes de enviar**, com a redação como parte menor do trabalho.
7. Possível vento a favor: minuta da ANS (consulta encerrada em 16/05/2026, status não confirmado) diz que procedimento previamente autorizado não poderia ser glosado. Seria uma classe de recurso de alta chance.
8. Serviço por êxito existe no Brasil (Feedback Services, Rivio, Revena, Skedia), mas **não achei nenhum percentual publicado**. Os números dos EUA (4% a 10% da arrecadação) são marketing de fornecedor.
9. **O regulamento do Hack Brasil não tem critério "Viabilidade".** Os quatro critérios, de mesmo peso: execução técnica, implementação técnica, impacto, comunicação. Modelo de negócio pesa pouco; demo funcionando e vídeo de 3 min pesam muito.
10. Recomendação curta no fim: manter software, reposicionar a narrativa para "fila + validação + prazo", e contar a história de serviço por êxito como modelo de cobrança, não como produto a construir agora.

---

## 1. A dor real do faturista de clínica média

### O que está sustentado

**Fluxo e travas do recurso (operadora, [REG]).** O Plan-Assiste MPU (operadora de autogestão) publica dois documentos que descrevem o fluxo na prática:

- [Manual Recurso de Glosa](https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Manual_Recurso_Glosa.pdf): o prestador entra no Portal TISS com CNPJ, tira o "Demonstrativo de Glosas" (por PEG, período ou data de pagamento), digita os dados no sistema interno, gera o XML e importa. O manual diz que o recurso é aceito **exclusivamente** como XML do tipo RECURSO_GLOSA, gerado pelo sistema do prestador. A documentação comprobatória segue por **outro canal**, em PDF (protocolo eletrônico do órgão). A justificativa de cada item tem limite de **500 caracteres, sem quebra de linha**. Os arquivos devem usar uma das duas últimas versões do padrão TISS. O exemplo do manual declara padrão 4.02.00 (o projeto usa 4.03.00; ver "não sabemos").
- [Erros comuns na importação de XML de recurso](https://planassiste.mpu.mp.br/prestadores/faturas/docs-faturas/Erros_importao_XMLS_Recurso.docx.pdf) (lido por extração local do PDF). Lista nove erros recorrentes: guia/evento não localizado porque `numeroGuiaOperadora`, `sequencialItem` ou `codGlosaItem` não batem com o demonstrativo; valor recursado maior que o glosado; evento já recusado (segundo recurso só depois que o PEG do primeiro estiver "FATURADO"); limite de recursos do termo de credenciamento ultrapassado, **sem mecanismo para reverter**; hash inválido quando o XML é editado à mão; códigos de tabela/glosa desatualizados. Diz também que a operadora **não converte PDF ou planilha em XML**: a responsabilidade é do sistema de faturamento do prestador. Cita cuidado com LGPD ao usar validadores online de XML.

**Cada operadora tem seu portal e seu prazo.** A ANS não fixa prazo geral. A [RN 503/2022](https://www.legisweb.com.br/legislacao/?id=429858) manda o contrato prever hipóteses de glosa, prazo de contestação, prazo de resposta e prazo de pagamento após revogação (só li isso via trecho de busca; não li o texto integral). Exemplos de contratos: [Fundação Copel](https://prestador.fcopel.org.br/wp-content/uploads/2024/11/Manual-do-prestador-Recurso-de-Glosa-Versao-.pdf) fala em 30 dias para recorrer e 30 para a operadora responder (trecho de busca); [PAS/Serpro](https://passerpro.qualirede.com.br/wp-content/uploads/2024/08/Manual-de-Recurso-de-Glosas-PAS-SERPRO.pdf) fala em 60 e 60 (trecho de busca). Consequência: prazo é dado de contrato por operadora, não constante.

**Escala do problema ([REG] via imprensa).** O [Painel de Indicadores de Glosa da ANS](https://www.gov.br/ans/pt-br/arquivos/acesso-a-informacao/perfil-do-setor/dados-e-indicadores-do-setor/painel-de-indicadores-de-glosa/indicadores_do_painel_de_glosa.pdf) (ficha técnica lida) mede tempo médio de pagamento, glosa inicial e final e guias sem retorno após 60 dias. Números do 1º semestre de 2025 (33,61 dias; glosa inicial 7,31%; final 7,14%) vêm do [Futuro da Saúde](https://futurodasaude.com.br/ans-revisao-norma-contratos-glosas/), não do painel; **não os conferi na fonte**. A própria ficha técnica avisa que uma guia "fechada" ainda pode receber recurso e isso não aparece no indicador, então a diferença inicial/final do painel **não** mede taxa de recuperação.

**Quem sofre ([ASSOC], parte interessada).** O texto da FBH hospedado pela ANS, [Glosas nos Serviços de Saúde](https://www.gov.br/ans/pt-br/acesso-a-informacao/participacao-da-sociedade/camara-de-saude-suplementar/Glosas_nos_Servios_de_Sade__FBH.pdf) (vice-presidente da FBH; lido por extração local), diz que prestadores pequenos e médios têm custo alto com equipes de recuperação e carecem de equipe médica e jurídica para contestar. Lista 14 tipos de glosa que a associação considera indevidos, entre eles: glosa administrativa por documento que foi enviado; troca de código TUSS sem base contratual; **erro de digitação de carteira/contrato, "na grande maioria das vezes irreversível"**; glosa de procedimento autorizado; glosa sem justificativa; glosa retroativa. É a tese de quem paga a conta; não é auditoria independente.

**Evidência de que muita glosa é administrativa e evitável.**

- [ACAD] [Santos e Rosa, Rev. Fac. Ciênc. Méd. Sorocaba, 2013](https://revistas.pucsp.br/index.php/RFCMS/article/download/17653/pdf/44264): 921 itens glosados (R$ 173,6 mil) em um hospital privado de SP junto a uma operadora; 91% administrativas, 9% técnicas; cerca de 22% do valor recursado acatado; 75% das glosas evitáveis. Limite: 1 hospital, 1 operadora, 2013. Não é clínica, não é o Brasil de hoje.
- [FORNECEDOR] [EDTI](https://www.escolaedti.com.br/glosa-hospitalar/) (escola que vende curso): caso ilustrativo de hospital com 61% administrativas, três causas concentrando 72% do valor (senha de autorização vencida, código divergente do laudo, falta de assinatura) e 38% de recuperação. São exemplos do texto, não pesquisa.

**Quem recorre pouco.** [FORNECEDOR] [GC Faturamento](https://gcfaturamento.com.br/) cita "recursos não interpostos" por falta de tempo, conhecimento ou equipe. [FORNECEDOR] vendors dos EUA dizem o mesmo (ver 2). Nenhum número independente de "% de glosas recorridas" no Brasil.

### O que NÃO encontrei

- Entrevista, post ou desabafo de faturista de clínica média (Reddit é bloqueado para a ferramenta de busca; não achei LinkedIn/Medium úteis).
- Quanto tempo em horas o faturista gasta por glosa.
- Percentual de glosas recorridas por clínicas no Brasil.
- Se o faturista digita no portal ou sobe XML na prática. As operadoras que li exigem XML, mas isso é fonte de operadora, não do dia a dia da clínica.

---

## 2. Concorrentes e o que usuários reclamam

### Brasil: ERPs/HIS e sistemas de clínica

| Produto | O que achei | Tipo |
|---|---|---|
| TOTVS | Documentação (TDN) descreve importação do XML de resposta e vínculo entre código de glosa interno e código TISS. Só li via trecho de busca; a página retornou 403 para leitura direta. | [FORNECEDOR] |
| Benner, MV, Tasy | Benner: página lida é institucional, **sem** menção a glosa. MV: só um case sem relação com glosa. Tasy: aparece como portal de recurso de uma operadora (Copel), não como módulo do prestador. **Não achei** documentação nem reclamação sobre glosa. | — |
| Feegow | Reclame Aqui (só trechos de busca; página 403 para leitura): ~99 reclamações, nota ~6,1 a 6,3. Temas: suporte, relatórios, integração Doctoralia, cancelamento. Uma reclamação sobre relatório de produção que duplicava guias TISS e distorcia repasse; outra sobre cadastro de convênio exigir inclusão manual de mais de 200 produtos por convênio. | [USUÁRIO], via trecho |
| Shosp | Título de reclamação: "Problema recorrente na geração de guias TISS impede envio de faturamento há quase 3 meses". Datas não obtidas. | [USUÁRIO], via trecho |
| iClinic, Clinicorp, Amplimed | iClinic tem nota 4,8 (22 avaliações) na Capterra UK, sem texto lido. Clinicorp: única reclamação achada é de nota fiscal. Amplimed: reclamações de financeiro/suporte, não confirmadas como TISS. | [USUÁRIO], fraco |

Leitura honesta: reclamação com **TISS/guia/faturamento** existe (Shosp, Feegow), mas é pouca e vem só de títulos e trechos de busca; o grosso é suporte e estabilidade. **Não achei** reclamação de que o sistema não ajuda a recorrer a glosa.

### Brasil: startups de glosa e ciclo de receita

Resumo do que as matérias dizem. Todas são **prevenção antes do envio**, para hospital, exceto onde indicado.

| Empresa | O que faz | Modelo | Fonte |
|---|---|---|---|
| Revena | Agentes leem prontuário e contratos e preparam a conta antes do envio. Hospitais. Seed de R$ 40 mi (jan/2026). | "paga só quando comprova perda evitada" (sem percentual). Números de eficácia são do fundador. | [Brazil Journal](https://braziljournal.com/a-startup-que-injeta-ai-no-contas-a-receber-dos-hospitais/), [Startupi](https://startupi.com.br/revena-capta-r-40-milhoes/) [NOTÍCIA]/[FORNECEDOR] |
| Rivio | Agentes IA encontram inconsistências do cadastro à reconciliação. Hospitais (80+ unidades segundo a empresa). Rodada de US$ 20 mi (dez/2025). | Descrita como assumir a gestão financeira e remunerar-se por "take rate" sobre faturamento; sem percentual. A [Exame](https://exame.com/negocios/esta-empresa-brasileira-tem-menos-de-um-ano-e-ja-vale-meio-bilhao/) fala em percentual sobre valor recuperado. | [Bloomberg Línea](https://www.bloomberglinea.com.br/startups/rivio-atrai-positive-ventures-para-melhorar-a-gestao-de-hospitais-com-uso-de-ia/) [NOTÍCIA] |
| Skedia | Software + IA + analistas; cruza guias com contratos; submissão e conciliação. Prestadores/clínicas, ~20 unidades. | "Faturamento gerenciado" (serviço com analistas). | [Startupi](https://startupi.com.br/skedia-healthtech-ia-faturamento-saude/), comunicado da empresa [FORNECEDOR] |
| Dino (CMSG) | Registro e acompanhamento de glosas. Matéria de 2021; não sei se existe. | Não achei. | [Canaltech](https://canaltech.com.br/startup/startup-cria-software-para-reduzir-divergencias-em-cobrancas-hospitalares-193743/) |
| Intuitive Care (Glosa Digital) | Captura glosas nos portais e envia recursos; alega 59% de recuperação. | Não achei. | [site](https://www.intuitivecare.com/glosa-digital) [FORNECEDOR] |
| Feedback Services | Recuperação de glosas como serviço; "só cobramos quando você recebe". | Êxito ou híbrido; **percentual não declarado**. | [site](https://recuperacaodeglosas.feedbackrj.com.br/) [FORNECEDOR] |
| Accrua | Não consegui ler (403). Só sei, por trecho de busca, que usa leitura de prontuário para evitar glosa. | — | — |

Nenhuma matéria lida traz reclamação de cliente dessas startups. Isso não prova que não existam.

### Exterior

- Waystar (AltitudeCreate): lançou IA generativa que redige cartas de recurso. Todo número vem do próprio comunicado ([Medical Economics](https://www.medicaleconomics.com/view/new-ai-can-autonomously-help-physicians-generate-appeal-letters-for-denied-claims)): "mais da metade das negativas é revertida", "63% recuperáveis, a maioria nunca retrabalhada". [FORNECEDOR], sem metodologia. Duas matérias lidas são o mesmo comunicado.
- Reclamação de usuário: só vi, em trecho de busca, uma avaliação de 1/5 de ZirMed (produto Waystar) sobre renovação automática e reajuste, e outra sobre suporte demorar semanas. São sobre contrato e suporte, **não** sobre redação de recurso. As páginas completas deram 403.
- AKASA, Cedar, Candid, Iodine, Experian Health, Ensemble: **não encontrei** reclamação nem preço verificável. Reddit r/medicalbilling não é acessível à ferramenta; **não encontrei** nada de lá.
- Custo de retrabalho: MGMA cita US$ 25,20 por claim retrabalhado (post de 2021, [MGMA](https://www.mgma.com/mgma-stats/6-keys-to-addressing-denials-in-your-medical-practice-s-revenue-cycle), via busca); outras fontes falam em US$ 57 a 118 por apelação. Fontes se contradizem; é dado dos EUA.

---

## 3. Onde o fluxo trava e o que a Recursa corrige

Ver tabela na seção 7. Aqui, o teste das três hipóteses.

### (a) Segurança/confiança ao enviar o documento: evidência **fraca**

- A única menção é incidental: o guia da Plan-Assiste pede cuidado com LGPD ao usar validadores online de XML.
- Não achei reclamação de usuário, nem de vazamento, nem de medo de enviar.
- O prestador já envia dados sensíveis por portal da operadora com login por CNPJ; o envio é infraestrutura existente.
- Para a Recursa: o fato de o dado ser sintético e o envio ser simulado torna este ponto irrelevante para a demo. Não tratar como diferencial.

### (b) Formato do documento (XML TISS, anexos, portais): evidência **a mais forte**

- Fontes de operadora ([REG]) descrevem exigência de XML nativo, limite de 500 caracteres, chaves que precisam coincidir com o demonstrativo, hash, `valorRecursado ≤ valorGlosado`, ordem entre recursos, limite por contrato, anexos por canal separado.
- A operadora publicou um guia de erros para que o prestador resolva sozinho, sem acionar a representação local, o que indica volume de retrabalho.
- Um título de reclamação no Reclame Aqui menciona não conseguir enviar o XML de recurso e falta de suporte (trecho de busca; não li a página).
- Contraponto honesto: ERPs maduros (ex.: TOTVS, segundo a própria documentação) já geram e importam XML. O problema persiste para quem tem sistema que não gera o recurso, ou erra, como sugerem as queixas sobre Shosp/Feegow, mas **não há dado de quantas clínicas médias estão nessa situação**.
- Para a Recursa: gerar o XML correto a partir do demonstrativo, validado contra o XSD, com as chaves casadas e as regras de limite/valor checadas antes do envio. O MVP já faz parte disso.

### (c) Checagem dos fatos: evidência **moderada, mas diferente do que a hipótese diz**

- O que tem base: muita glosa nasce de erro evitável e **administrativo** (estudo de 2013: 91% / 75%; FBH: erro de carteira, autorização vencida, código divergente). Isso aponta para **validar antes de enviar** e **checar o dado contra contrato/guia** — ou seja, prevenção.
- Sobre "risco de a IA inventar fato": é uma propriedade do desenho (o domínio decide os fatos; o LLM só redige), **não** uma dor de mercado documentada. **Não achei** reclamação de usuário sobre alucinação em recurso. Waystar vende redação generativa de carta, o que sugere que a ideia é aceita pelo mercado americano, mas isso é alegação do fornecedor.
- Com limite de 500 caracteres por item na operadora lida, a "carta longa" tem menos peso do que a spec sugere. A justificativa precisa ser curta e verdadeira.

**Veredito:** (b) é a mais sustentada; (c) vale, reformulada como validação/prevenção e rastreabilidade das fontes; (a) não tem evidência.

---

## 4. A sacada que podemos estar perdendo

Em ordem do que a evidência sustenta, com confiança honesta.

1. **Decidir o que recorrer, e quando, por contrato.** Moderada. A taxa de êxito do recurso aparece como 22% (estudo) a 38% (caso EDTI) até 25–59% (marketing); isso é **baixo e muito variável**. O custo de apelar nos EUA é de dezenas de dólares por claim. Em ticket pequeno, recorrer pode não compensar. A fila por valor × chance × prazo já existe no MVP; falta **mostrar o que NÃO recorrer** e o custo de recorrer como parte da história. O prazo por operadora é dado de contrato (30/60 dias nos exemplos), então um acompanhamento de prazo contratual é valor concreto. Evidência: indireta; o fato de existirem prazos distintos é sólido, o ganho de "não recorrer" é inferência.
2. **Prevenir antes do envio.** Moderada. Onde as startups brasileiras estão levantando dinheiro (Revena, Rivio, Skedia). O MVP já tem validação XSD + regras de contrato. Risco: competir de frente com startups financiadas, hoje focadas em hospital.
3. **Conciliação automática do demonstrativo.** Fraca a moderada. É o passo manual que antecede tudo (copiar colunas do demonstrativo para o sistema, segundo o manual lido). Existem produtos de conciliação (ex.: um produto "Zero Glosa" citado em trecho de busca), mas sem avaliação de usuários.
4. **"Autorizada não se glosa."** Fraca, mas específica. A FBH lista glosa de procedimento autorizado como prática indevida, e a ANS propôs em minuta (consulta pública encerrada em 16/05/2026; **status final não confirmado**) que procedimentos previamente autorizados não poderiam ser glosados, salvo divergência apontada por auditoria ([Futuro da Saúde](https://futurodasaude.com.br/ans-revisao-norma-contratos-glosas/)). Se virar regra, "tinha autorização" seria a classe de recurso de maior chance. Para a demo, um item da fila marcado "autorizado e glosado" mostraria a lógica do score. É sugestão; não há dado que prove chance alta.
5. **Ganho de tempo.** Fraca como argumento isolado: não achei medição de horas.

O que a evidência **não** sustenta: que redigir o texto é o gargalo.

---

## 5. SaaS operado pela faturista ou serviço por êxito?

### O que existe no Brasil

- Serviço por êxito ou híbrido: Feedback Services e MCH (percentual sobre o recuperado, **sem percentual publicado**); Rivio e Revena com cobrança atrelada a resultado/receita (hospital, sem percentual); Skedia com analistas.
- Advogados médicos atuam em cobrança de operadoras; honorários não declarados.
- **Não encontrei nenhum percentual de comissão publicado.** O número de 20–30% que costuma circular **não tem fonte aqui**. Para os EUA, vendors citam 4% a 10% da arrecadação para outsourcing de billing; é marketing e é outra coisa (billing completo, não recurso de glosa).

### Comparação

| | SaaS operado pela faturista | Serviço por êxito com software atrás |
|---|---|---|
| Quem paga e quando | Clínica, mensalidade ou por uso. Receita previsível. | Clínica, só depois de receber. Receita = taxa × valor efetivamente pago. |
| Margem | Alta se a clínica opera; vendas dependem de provar ROI. | Margem depende de quanta mão de obra humana por glosa; taxa de êxito de 22–38% e tickets pequenos apertam. |
| Escala | Escala com produto. | Escala com analistas, a menos que a automação seja alta. |
| Risco | Baixo: a clínica decide e envia. | Maior: a Recursa passa a falar pela clínica; erro tem custo de reputação e jurídico (**não validei regras de OAB/atuação; consultar advogado**). |
| Fricção de venda | Clínica sem faturista dedicada não opera o software. O público do MVP é justamente a clínica sem equipe de recurso (spec). | Menor fricção: "só paga se recuperar". É onde as startups financiadas estão. |
| Compatível com o escopo atual | Sim. | **Não sem mudar escopo.** AGENTS.md exclui integração real com portal e envio real; serviço implica operar portais de verdade. |

### Exercício de ordem de grandeza (hipótese, não dado)

Clínica com R$ 500 mil/mês de faturamento de convênio, glosa inicial de 7% = R$ 35 mil. Se um terço fosse recorrível e 30% fosse recuperado, são ~R$ 3,5 mil recuperados no mês; a 20% de comissão (percentual **assumido**, sem fonte), cerca de R$ 700/mês. Mostra que, para clínica média, a receita por êxito sozinha é pequena; só fecha com volume de clínicas ou com cobrança que inclua prevenção. É aritmética ilustrativa.

### Implicação para o hackathon

Ver seção 6: não há critério "Viabilidade". O modelo de cobrança entra em **Impacto** e **Comunicação**, não em nota própria. Isso pesa a favor de **manter o software** (que já roda e é auditável) e **contar o êxito como modelo de cobrança** (a spec já tem taxa de êxito sobre valor pago).

---

## 6. Hack Brasil 2026

Fonte: [hackbrasil.com](https://hackbrasil.com/) e [regulamento](https://hackbrasil.com/regulamento) (versão de 09/11/2026), lidos por um subagente; conferi o resultado pelo texto reportado, não rebaixei as páginas.

**Critérios (item 9, mesmo peso):**

1. Execução técnica: o produto funciona e está completo?
2. Implementação técnica: arquitetura, qualidade do código, escolha de tecnologias.
3. Impacto do projeto: efeito sobre o problema e o público da trilha.
4. Qualidade da comunicação: vídeo (fase online) e apresentação ao júri (final).

Cada jurado dá 0–10 por critério (0–40 no total); média entre jurados. Nota mínima de 20 para ir à final. Desempate: maior nota em execução técnica; depois impacto. **Não existe critério "Viabilidade".**

**Trilha Pagamentos & finanças (item 5.2):** como pessoas e empresas "pagam, recebem, guardam e investem dinheiro"; exemplos incluem gestão financeira de pequenas empresas, infraestrutura de pagamentos, agentes financeiros. Item 6.9: em finanças, a demo deve usar ambiente de teste ou simulação, não transações reais. Isso combina com o `OperadoraPort` simulado. Risco: o júri pode ver o projeto como Saúde & bem-estar e realocar (5.5); a justificativa é "recebimento de recebíveis de convênio por pequenas empresas (clínicas)". Em saúde, é proibido usar dados reais de pacientes (6.9), o que o projeto já respeita.

**Submissão (item 7):** até 30/11/2026 23h59 (Brasília). Obrigatórios: nome e descrição, trilha, repositórios públicos no GitHub, **link de demo funcionando**, **vídeo de até 3 minutos** acessível sem login que mostre o produto funcionando, aceite do regulamento. A demo deve ficar no ar durante a avaliação. Fase online avalia o último commit até o prazo.

**Repositório (item 6):** repositórios criados depois de 04/11 às 21h, com todo o histórico depois disso. Conferi: o primeiro commit do repositório local é de 08/11/2026 14:57, então atende. Licença não é obrigatória. Congelamento de 30/11 a 12/12: commits nesse período podem desclassificar.

**Final (item 8):** os 5 melhores de cada trilha, que atinjam 20 pontos; presencial em São Paulo em 12/12; todos os integrantes presentes; viagem por conta do time. Formato da apresentação final: **não encontrei**; será enviado por e-mail aos finalistas. Duração de pitch na fase online: **não encontrei** além do vídeo de 3 min. Exigência de "protótipo/MVP" como tal: **não encontrei**; a exigência é produto funcionando.

**Prêmios:** os divulgados são do geral (1º a 3º), não por trilha, com créditos de patrocinadores e prêmios em dinheiro da Convex (US$ 6 mil). Não são relevantes para a decisão de modelo.

**O que isso implica:**

- O que decide nota é demo funcionando (execução), qualidade do código (implementação), efeito para o público da trilha (impacto) e vídeo claro (comunicação). Virar "serviço" não ganha ponto e desvia esforço do que é avaliado.
- Para **Impacto**, o argumento é a dor que mostramos acima (prestador pequeno/médio sem equipe; operadora que exige XML nativo; glosas administrativas evitáveis), com a ressalva de que os números são parciais.
- Para **Comunicação**, o vídeo de 3 min já está desenhado na spec. A pesquisa sugere abrir pelo que trava (chaves do demonstrativo, XML, prazo por operadora) e não por "IA escreve carta".
- O fechamento com precisão/recall das regras (spec, passo 6) reforça Execução e Implementação.

---

## 7. Etapa do fluxo × quem trava × o que a Recursa pode fazer

| Etapa | Quem trava / onde dói (evidência) | O que a Recursa pode fazer |
|---|---|---|
| Receber o demonstrativo | Faturista entra no portal de cada operadora e emite o relatório; formato e período variam (manual MPU). Sem dado de tempo gasto. | Upload do demonstrativo; no MVP já aceita. Suposição: operadoras diferentes têm layouts diferentes. |
| Conciliar item a item | Copiar colunas do demonstrativo para o sistema interno, chaves devem bater (manual e guia de erros MPU). | Conciliação automática com 4 categorias (spec). Medir precisão/recall. |
| Entender o motivo | Glosa sem justificativa é tipo de glosa citado pela FBH; códigos de glosa mudam entre versões TISS (guia de erros). | Traduzir código ANS em motivo em português e ligar à cláusula do contrato. |
| Decidir o que recorrer | Equipe pequena não recorre a tudo; taxa de êxito baixa e variável (22–38%); custo de recorrer. Evidência fraca/indireta. | Fila por valor × chance × prazo; **mostrar o que não recorrer** e por quê. |
| Redigir o recurso | Justificativa limitada a 500 caracteres no exemplo lido; falta de conhecimento técnico (vendor). Dor menor do que a spec supõe. | Carta/justificativa curta com cada afirmação ligada a uma fonte; faturista aprova. |
| Montar o XML e anexos | Erros de chave, hash, valor recursado maior que glosado, limite de recursos, versão TISS, anexos em canal separado (guia MPU). **Evidência mais forte.** | Gerar XML válido (XSD) com checagens pré-envio; listar anexos exigidos. |
| Enviar | Portal por operadora, login por CNPJ; segundo recurso só após PEG "FATURADO". | Simulado no MVP. Em produto real, depende de integração por operadora (fora do escopo). |
| Acompanhar resposta e prazo | Prazo por contrato (30/60 dias nos exemplos); ANS não fixa. Sem dado de quem perde prazo. | Prazo por contrato na fila; marcar expirado. |
| Cobrar | Operadora paga com atraso; inadimplência citada pela FBH. | Registro de pago/negado; taxa de êxito só sobre valor pago (MVP). |

---

## 8. O que sabemos e o que é só suposição

### Sabemos (com fonte)

- Operadoras lidas exigem recurso como XML TISS gerado pelo sistema do prestador, com 500 caracteres por justificativa, chaves que coincidem com o demonstrativo, hash, limites; anexos em outro canal. (Plan-Assiste MPU, uma operadora.)
- A ANS deixa prazos de contestação e resposta ao contrato (RN 503, via trecho de busca).
- Em um estudo acadêmico (hospital, 2013), maioria administrativa e evitável, e baixa taxa de acatamento do valor recursado.
- Startups brasileiras financiadas vendem prevenção, para hospitais, com modelo ligado a resultado ou comissão sobre receita.
- O regulamento do Hack Brasil tem quatro critérios de mesmo peso e não tem "Viabilidade".
- Existem reclamações de usuários de Shosp e Feegow sobre guias TISS e relatórios.

### É suposição ou só alegação

- Que clínica média sofra mais com **recurso** do que com envio inicial e cadastro.
- Taxa de êxito de recurso (22% a 59% conforme a fonte; todos com problemas de origem).
- "63% recuperáveis", "mais da metade revertida" (Waystar): alegação.
- Comissão de êxito típica no Brasil: **sem dado**.
- Que a chance composta (motivo + histórico + reincidência) seja o modelo certo: não validado, já listado na spec.
- Que a minuta da ANS sobre procedimento autorizado tenha virado regra: **não confirmado**.
- Que o padrão TISS 4.03.00 seja o exigido hoje: o exemplo da operadora usa 4.02.00 e diz "uma das duas últimas versões". **Não confirmei qual versão a ANS exige agora.** Vale checar antes da demo.
- Tempo gasto pelo faturista, horas por glosa.
- Que clínicas queiram pagar por êxito em vez de mensalidade.

### Limites desta pesquisa

- Reclame Aqui, Capterra, Software Advice, TOTVS TDN e Accrua devolveram erro de acesso para leitura direta; usei só trechos de busca e marquei assim.
- Reddit r/medicalbilling e posts de LinkedIn não foram acessíveis.
- Entrevista com faturista continua sendo a evidência que falta.

---

## 9. Recomendação final (opinativa)

- **Hipótese mais forte: (b), formato e encanamento do recurso.** (c) vem em segundo, mas como "validar antes de enviar", não como "a IA não inventa". (a) não tem evidência; não gastar tempo de pitch nisso.
- **Sacada provável:** o valor está em **decidir o que recorrer e quando** (por contrato, por operadora) e em **não deixar o XML falhar**, com a redação como parte menor do trabalho. A frase de abertura do vídeo deveria ser sobre chaves, prazo e fila, não sobre carta.
- **SaaS ou serviço:** **manter software** para o hackathon. Serviço por êxito não é pontuado, conflita com o escopo (sem envio real) e tem risco jurídico e de margem não validados. Apresentar a taxa de êxito como **modelo de cobrança** do software (já na spec), e citar o serviço como evolução. Antes de qualquer pitch comercial, entrevistar 3 a 5 faturistas para confirmar tempo gasto e se pagam por êxito.
- **Para a spec:** (1) mostrar na fila o que **não** recorrer; (2) item "autorizado e glosado" como classe de alta chance, marcado como hipótese; (3) conferir a versão TISS exigida; (4) escolher a trilha Pagamentos & finanças e preparar a justificativa caso o júri realoque.
