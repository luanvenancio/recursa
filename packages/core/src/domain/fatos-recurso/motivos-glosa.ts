/**
 * Descrição em palavras dos códigos de glosa usados nos dados sintéticos.
 * SINTÉTICO: não reflete a tabela oficial da ANS (TISS, tabela 38).
 * Código fora da tabela não ganha texto inventado: o fato fica só com o código.
 */
const MOTIVOS: Readonly<Record<string, string>> = {
  "1801": "Autorização prévia não localizada",
  "1705": "Quantidade acima da contratada",
  "1301": "Documentação incompleta",
  "1001": "Beneficiário fora da cobertura na data",
};

export const motivoDaGlosa = (codigo: string): string | undefined => MOTIVOS[codigo];
