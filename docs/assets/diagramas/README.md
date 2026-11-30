# Diagramas do README

Fonte: `camadas.mmd` e `recurso.mmd` (o mesmo código que fica recolhido no README).
Cores do tema Zeron, claro e escuro, em `claro.json` e `escuro.json`.

Para gerar de novo depois de mudar um `.mmd` (o código no README precisa ser atualizado junto):

```bash
cd docs/assets/diagramas
bunx -p @mermaid-js/mermaid-cli mmdc -i camadas.mmd -o camadas-claro.svg -c claro.json -b "#fafafb"
bunx -p @mermaid-js/mermaid-cli mmdc -i camadas.mmd -o camadas-escuro.svg -c escuro.json -b "#131316"
bunx -p @mermaid-js/mermaid-cli mmdc -i recurso.mmd -o recurso-claro.svg -c claro.json -b "#fafafb"
bunx -p @mermaid-js/mermaid-cli mmdc -i recurso.mmd -o recurso-escuro.svg -c escuro.json -b "#131316"
```
