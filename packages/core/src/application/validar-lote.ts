import type { Lote } from "../contracts";
import { type Result, erro, ok } from "../domain/result";
import { type Violacao, validarContrato } from "../domain/validacao-contrato/validar";
import type { ErroValidacaoXml, RepositoryPorts, ValidadorXmlPort } from "../ports";
import { type ErroApp, protegido } from "./erros";

export type ResultadoValidacao = {
  /** XSD válido E zero violações de contrato. */
  aceito: boolean;
  xsd: { valid: boolean; erros: ErroValidacaoXml[] };
  violacoes: Violacao[];
};

/** Valida o lote (XSD + contrato); só persiste o lote se for aceito (persistir: false desliga). */
export async function validarLote(
  deps: { repos: RepositoryPorts; validadorXml: ValidadorXmlPort },
  entrada: { xml: string; lote: Lote; persistir?: boolean },
): Promise<Result<ResultadoValidacao, ErroApp>> {
  const { lote } = entrada;
  const contrato = await protegido(() =>
    deps.repos.contratos.buscar(lote.clinicaId, lote.operadoraId),
  );
  if (contrato._tag === "erro") return contrato;
  if (!contrato.valor) {
    return erro({
      tipo: "contrato_nao_encontrado",
      clinicaId: lote.clinicaId,
      operadoraId: lote.operadoraId,
    });
  }

  const xsd = await protegido(() => deps.validadorXml.validar(entrada.xml));
  if (xsd._tag === "erro") return xsd;

  const regras = validarContrato(lote, contrato.valor);
  if (regras._tag === "erro") return erro({ tipo: "dominio", detalhe: regras.erro });

  const aceito = xsd.valor.valid && regras.valor.length === 0;
  if (aceito && entrada.persistir !== false) {
    const salvo = await protegido(() => deps.repos.lotes.salvar(lote));
    if (salvo._tag === "erro") return salvo;
  }
  return ok({ aceito, xsd: xsd.valor, violacoes: regras.valor });
}
