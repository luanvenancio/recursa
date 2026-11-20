import type { Recurso } from "../contracts";
import { type Checagem, checagensDoRecurso, reprovadas } from "../domain/checagens/checagens";
import { diasRestantes } from "../domain/fila/prazo";
import { textoDe } from "../domain/justificativa/justificativa";
import { type Result, erro, ok } from "../domain/result";
import type { Clock, RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";
import { localizarItem } from "./localizar";

export type ChecagensRecurso = { recursoId: string; checagens: Checagem[]; todasOk: boolean };

type Deps = { repos: RepositoryPorts; clock: Clock };

/** O que o recurso declara sobre a glosa, lido dos fatos que ele guardou na geração. */
function declarado(recurso: Recurso) {
  const dado = (prefixo: string, chave: string) =>
    recurso.fatos?.find((f) => f.id.startsWith(prefixo))?.dados?.[chave];
  const texto = (v: string | number | undefined) => (v === undefined ? undefined : String(v));
  const valor = dado("fato:glosa:", "valorGlosado");
  return {
    itemId: texto(dado("fato:item:", "itemId")),
    guiaNumero: texto(dado("fato:guia:", "guiaNumero")),
    codigoGlosa: texto(dado("fato:glosa:", "codigoGlosa")),
    valorRecursado: valor === undefined ? undefined : Number(valor),
    justificativa: recurso.justificativa ? textoDe(recurso.justificativa) : recurso.carta,
  };
}

/**
 * Confere o recurso contra o que está registrado hoje: prazo pelo relógio e pelo contrato,
 * glosa do demonstrativo, regras do recurso da operadora e recursos já enviados do item.
 */
export async function avaliarRecurso(
  deps: Deps,
  recurso: Recurso,
): Promise<Result<Checagem[], ErroApp>> {
  const lidos = await protegido(async () => ({
    glosa: await deps.repos.glosas.buscarPorItem(recurso.itemId),
    lotes: await deps.repos.lotes.listar(),
    recursos: await deps.repos.recursos.listar(),
  }));
  if (lidos._tag === "erro") return lidos;
  const { glosa, lotes, recursos } = lidos.valor;
  const achado = localizarItem(lotes, recurso.itemId);
  if (!glosa || !achado) return erro({ tipo: "glosa_nao_encontrada", itemId: recurso.itemId });
  const { lote } = achado;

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

  const dias = diasRestantes(lote.dataEnvio, deps.clock.hoje(), contrato.valor.prazoRecursoDias);
  if (dias._tag === "erro") return erro({ tipo: "dominio", detalhe: dias.erro });

  const recursosAnteriores = recursos.filter(
    (r) =>
      r.itemId === recurso.itemId &&
      r.id !== recurso.id &&
      (r.status === "enviado" || r.status === "respondido"),
  ).length;

  return ok(
    checagensDoRecurso({
      diasRestantes: dias.valor,
      glosa,
      recurso: declarado(recurso),
      recursosAnteriores,
      regras: contrato.valor.regrasRecurso ?? [],
    }),
  );
}

/** Checagens de um recurso em qualquer estado, para a tela mostrar antes do envio. */
export async function checarRecurso(
  deps: Deps,
  entrada: { recursoId: string },
): Promise<Result<ChecagensRecurso, ErroApp>> {
  const r = await protegido(() => deps.repos.recursos.buscar(entrada.recursoId));
  if (r._tag === "erro") return r;
  if (!r.valor) return erro({ tipo: "recurso_nao_encontrado", recursoId: entrada.recursoId });
  const checagens = await avaliarRecurso(deps, r.valor);
  if (checagens._tag === "erro") return checagens;
  return ok({
    recursoId: r.valor.id,
    checagens: checagens.valor,
    todasOk: reprovadas(checagens.valor).length === 0,
  });
}
