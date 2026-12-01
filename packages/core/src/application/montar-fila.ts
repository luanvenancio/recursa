import type { Centavos, Contrato, Glosa, Lote } from "../contracts";
import { motivoDaGlosa } from "../domain/fatos-recurso/motivos-glosa";
import { derivarHistorico } from "../domain/fila/historico";
import { diasRestantes } from "../domain/fila/prazo";
import {
  CORTE_PADRAO,
  type Recomendacao,
  type ResumoFila,
  recomendar,
  resumirFila,
  retornoEsperado,
} from "../domain/fila/recomendacao";
import { type EntradaFila, type ItemFila, montarFila } from "../domain/fila/score";
import { type Result, erro, ok } from "../domain/result";
import type { Clock, RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";

export type ItemFilaRecurso = ItemFila & {
  loteId: string;
  operadoraId: string;
  guiaNumero: string;
  codigoGlosa: string;
  /** Motivo da glosa em palavras; ausente quando o código não está na tabela. */
  motivoGlosa?: string;
  valorGlosado: Centavos;
  /** Dias até o fim do prazo de recurso; negativo = vencido. */
  diasRestantes: number;
  /** Taxa de êxito do contrato clínica-operadora (fração cobrada só sobre o valor pago). */
  taxaExito: number;
  /** Valor glosado × chance de êxito, em centavos. Estimativa, não promessa. */
  retornoEsperado: Centavos;
  /** Retorno esperado contra o corte da fila; a faturista pode recorrer mesmo assim. */
  recomendacao: Recomendacao;
};
export type FilaRecurso = {
  ativa: ItemFilaRecurso[];
  expirados: ItemFilaRecurso[];
  /** Agregados da fila ativa para o topo da tela, com o corte aplicado. */
  resumo: ResumoFila;
};

type Info = { lote: Lote; glosa: Glosa };
const par = (clinicaId: string, operadoraId: string) => `${clinicaId}|${operadoraId}`;

/**
 * Monta a fila de recurso: lê glosas, contrato, histórico e reincidência (semente
 * dos repositórios + recursos já respondidos), e delega o score ao domínio.
 * Glosas com recurso aprovado (ou além) saem da fila; rascunho fica. Dias restantes contam da data de envio do lote.
 * `corte` (centavos de retorno esperado) separa "vale recorrer" de "não compensa".
 */
export async function montarFilaRecurso(
  deps: { repos: RepositoryPorts; clock: Clock },
  opcoes: { corte?: Centavos } = {},
): Promise<Result<FilaRecurso, ErroApp>> {
  const corte = opcoes.corte ?? CORTE_PADRAO;
  if (!Number.isFinite(corte) || corte < 0) {
    return erro({ tipo: "dominio", detalhe: { tipo: "corte_invalido", corte } });
  }
  const lidos = await protegido(async () => {
    const lotes = await deps.repos.lotes.listar();
    const recursos = await deps.repos.recursos.listar();
    const infos: Info[] = [];
    for (const lote of lotes) {
      for (const glosa of await deps.repos.glosas.listarPorLote(lote.id))
        infos.push({ lote, glosa });
    }
    const contratos = new Map<string, Contrato | null>();
    const sementeHistorico = new Map<string, { recursos: number; exitos: number }>();
    const sementeReinc = new Map<string, number>();
    for (const { lote, glosa } of infos) {
      const k = par(lote.clinicaId, lote.operadoraId);
      if (!contratos.has(k)) {
        contratos.set(k, await deps.repos.contratos.buscar(lote.clinicaId, lote.operadoraId));
        sementeHistorico.set(k, await deps.repos.historico.obter(lote.clinicaId, lote.operadoraId));
      }
      const kc = `${k}|${glosa.codigoGlosa}`;
      if (!sementeReinc.has(kc)) {
        sementeReinc.set(
          kc,
          await deps.repos.historico.reincidencias(
            lote.clinicaId,
            lote.operadoraId,
            glosa.codigoGlosa,
          ),
        );
      }
    }
    return { recursos, infos, contratos, sementeHistorico, sementeReinc };
  });
  if (lidos._tag === "erro") return lidos;
  const { recursos, infos, contratos, sementeHistorico, sementeReinc } = lidos.valor;

  const porItem = new Map(infos.map((i) => [i.glosa.itemId, i]));
  // Rascunho não tira da fila: abrir a revisão já gera um, e a faturista precisa poder
  // voltar à glosa. Ela sai quando o recurso é aprovado (enviado/respondido vêm depois).
  const comRecurso = new Set(recursos.filter((r) => r.status !== "rascunho").map((r) => r.itemId));
  const respondidos = recursos
    .filter((r) => r.status === "respondido")
    .flatMap((r) => {
      const info = porItem.get(r.itemId);
      return info
        ? [{ info, pago: r.resultado === "pago", codigoGlosa: info.glosa.codigoGlosa }]
        : [];
    });

  const hoje = deps.clock.hoje();
  const entradas: EntradaFila[] = [];
  for (const { lote, glosa } of infos) {
    if (comRecurso.has(glosa.itemId)) continue;
    const k = par(lote.clinicaId, lote.operadoraId);
    const contrato = contratos.get(k);
    if (!contrato) {
      return erro({
        tipo: "contrato_nao_encontrado",
        clinicaId: lote.clinicaId,
        operadoraId: lote.operadoraId,
      });
    }
    const dias = diasRestantes(lote.dataEnvio, hoje, contrato.prazoRecursoDias);
    if (dias._tag === "erro") return erro({ tipo: "dominio", detalhe: dias.erro });

    const doPar = respondidos.filter(
      (r) => par(r.info.lote.clinicaId, r.info.lote.operadoraId) === k,
    );
    const derivado = derivarHistorico(
      sementeHistorico.get(k) ?? { recursos: 0, exitos: 0 },
      sementeReinc.get(`${k}|${glosa.codigoGlosa}`) ?? 0,
      doPar,
      glosa.codigoGlosa,
    );
    entradas.push({
      itemId: glosa.itemId,
      codigoGlosa: glosa.codigoGlosa,
      valorGlosado: glosa.valorGlosado,
      diasRestantes: dias.valor,
      prazoRecursoDias: contrato.prazoRecursoDias,
      ...derivado,
    });
  }

  const fila = montarFila(entradas);
  if (fila._tag === "erro") return erro({ tipo: "dominio", detalhe: fila.erro });

  const diasPorItem = new Map(entradas.map((e) => [e.itemId, e.diasRestantes]));
  const enriquecer = (item: ItemFila): ItemFilaRecurso[] => {
    const m = porItem.get(item.itemId);
    const dias = diasPorItem.get(item.itemId);
    const contrato = m ? contratos.get(par(m.lote.clinicaId, m.lote.operadoraId)) : undefined;
    if (!m || dias === undefined || !contrato) return [];
    const retorno = retornoEsperado(item.valorGlosado, item.chance);
    const motivo = motivoDaGlosa(m.glosa.codigoGlosa);
    return [
      {
        ...item,
        loteId: m.lote.id,
        operadoraId: m.lote.operadoraId,
        guiaNumero: m.glosa.guiaNumero,
        codigoGlosa: m.glosa.codigoGlosa,
        ...(motivo === undefined ? {} : { motivoGlosa: motivo }),
        diasRestantes: dias,
        taxaExito: contrato.taxaExito,
        retornoEsperado: retorno,
        recomendacao: recomendar(retorno, corte),
      },
    ];
  };
  const ativa = fila.valor.ativa.flatMap(enriquecer);
  return ok({
    ativa,
    expirados: fila.valor.expirados.flatMap(enriquecer),
    resumo: resumirFila(ativa, corte),
  });
}
