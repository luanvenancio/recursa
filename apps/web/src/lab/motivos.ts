/**
 * PROTÓTIPO (/lab). Descrição em palavras dos códigos de glosa usados nos dados sintéticos.
 * SINTÉTICO: não reflete a tabela oficial da ANS. Na versão real, essa tabela vem do domínio.
 */
const MOTIVOS: Readonly<Record<string, string>> = {
  "1801": "Autorização prévia não localizada",
  "1705": "Quantidade acima da contratada",
  "1301": "Documentação incompleta",
  "1001": "Beneficiário fora da cobertura na data",
};

export const motivoDe = (codigo: string) => MOTIVOS[codigo] ?? `Motivo ${codigo}`;
