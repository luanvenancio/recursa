# T01 — perguntas (BLOCKED no triage)

O spec exige validar contra "o XSD oficial da ANS" 4.03.00, mas esse arquivo não existe no repo
(nenhum *.xsd, sem pasta scripts/ ou fixtures/), e xmllint-wasm ainda não está nas dependências.

1. De onde vem o XSD 4.03.00? Posso baixá-lo do portal da ANS (precisa da sua autorização
   explícita: nome do arquivo, origem e tamanho) ou você prefere colocá-lo no repo você mesmo
   (ex.: `fixtures/xsd/`)? Ele pode ser commitado (licença/redistribuição)?
2. O XSD oficial vem em vários arquivos (tissV4_03_00.xsd + tissSimpleTypesV4_03_00.xsd +
   tissComplexTypesV4_03_00.xsd etc.). Confirma que o spike deve carregar o conjunto completo?
3. Posso adicionar `xmllint-wasm` como dependência (bun add) em qual workspace — packages/core
   proíbe I/O, então sugiro apps/api ou um novo workspace. Qual?

Obs.: o repo não tem commits ainda (master vazio), então não há <start-commit> para o review.
