import type { Glosa, ItemDemonstrativo, Lote } from "../contracts";
import { type ItemConciliado, conciliar } from "../domain/conciliacao/conciliar";
import { derivarGlosas } from "../domain/conciliacao/derivar-glosas";
import { demonstrativoSemCorrespondencia } from "../domain/conciliacao/sem-correspondencia";
import {
  type ErroParse,
  type LoteXml,
  paraLote,
  parseLoteXml,
} from "../domain/lote-xml/parse-lote";
import { type Result, erro, ok } from "../domain/result";
import type { RepositoryPorts, ValidadorXmlPort } from "../ports";
import { type ErroApp, protegido } from "./erros";
import { type ResultadoValidacao, validarLote } from "./validar-lote";

export type ResultadoRecebimento = ResultadoValidacao & {
  /** Presente quando o XML não pôde ser lido (o XSD ainda é reportado). */
  leitura?: ErroParse;
  lote?: Lote;
  /** Presente só quando o lote foi aceito. */
  conciliacao?: {
    itens: ItemConciliado[];
    glosas: Glosa[];
    /** Linhas do demonstrativo sem item faturado correspondente (ignoradas). */
    demonstrativoSemCorrespondencia: ItemDemonstrativo[];
  };
};

export type IdentificarLote = (lote: LoteXml) => { clinicaId: string; operadoraId: string } | null;

/**
 * Recebe um lote: lê o XML, identifica clínica/operadora, valida (XSD + contrato) e, se
 * aceito, concilia com o demonstrativo e persiste. Rejeição não é erro: devolve aceito=false.
 */
export async function receberLote(
  deps: { repos: RepositoryPorts; validadorXml: ValidadorXmlPort; identificar: IdentificarLote },
  entrada: { xml: string; demonstrativo: readonly ItemDemonstrativo[] },
): Promise<Result<ResultadoRecebimento, ErroApp>> {
  const lido = parseLoteXml(entrada.xml);
  if (lido._tag === "erro") {
    // Sem lote para validar o contrato, mas o XSD ainda diz onde está o problema.
    const xsd = await protegido(() => deps.validadorXml.validar(entrada.xml));
    if (xsd._tag === "erro") return xsd;
    return ok({ aceito: false, xsd: xsd.valor, violacoes: [], leitura: lido.erro });
  }

  const ids = deps.identificar(lido.valor);
  if (!ids) return erro({ tipo: "operadora_desconhecida", registroANS: lido.valor.registroANS });
  const lote = paraLote(lido.valor, ids);

  // Nota: buscar+salvar não é atômico (envios concorrentes do mesmo lote podem passar);
  // aceitável na demo em memória, adapters reais precisam de unicidade no id do lote.
  const existente = await protegido(() => deps.repos.lotes.buscar(lote.id));
  if (existente._tag === "erro") return existente;
  if (existente.valor) return erro({ tipo: "lote_ja_existe", loteId: lote.id });

  // Valida sem persistir: nada é gravado se a conciliação também não passar.
  const validado = await validarLote(
    { repos: deps.repos, validadorXml: deps.validadorXml },
    { xml: entrada.xml, lote, persistir: false },
  );
  if (validado._tag === "erro") return validado;
  if (!validado.valor.aceito) return ok({ ...validado.valor, lote });

  const conciliado = conciliar(lote, entrada.demonstrativo);
  if (conciliado._tag === "erro") return erro({ tipo: "dominio", detalhe: conciliado.erro });
  const glosas = derivarGlosas(conciliado.valor);

  const lotePersistido = await protegido(() => deps.repos.lotes.salvar(lote));
  if (lotePersistido._tag === "erro") return lotePersistido;
  const glosasPersistidas = await protegido(() => deps.repos.glosas.salvar(lote.id, glosas));
  if (glosasPersistidas._tag === "erro") return glosasPersistidas;
  return ok({
    ...validado.valor,
    lote,
    conciliacao: {
      itens: conciliado.valor,
      glosas,
      demonstrativoSemCorrespondencia: demonstrativoSemCorrespondencia(lote, entrada.demonstrativo),
    },
  });
}
