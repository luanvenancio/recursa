import type { ErroValidacaoXml, ValidadorXmlPort } from "../../ports";

/**
 * ValidadorXmlPort fake: aceita tudo por padrão; `regra` permite devolver erros
 * (ou lançar, para simular falha do port) em testes. O XSD real roda fora do core.
 */
export function criarValidadorXmlFake(
  regra: (xml: string) => ErroValidacaoXml[] = () => [],
): ValidadorXmlPort {
  return {
    async validar(xml) {
      const erros = regra(xml);
      return { valid: erros.length === 0, erros };
    },
  };
}
