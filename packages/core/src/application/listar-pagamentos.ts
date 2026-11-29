import { motivoDaGlosa } from "../domain/fatos-recurso/motivos-glosa";
import { type Result, ok } from "../domain/result";
import type { RegistroTaxaExito, RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";
import { localizarItem } from "./localizar";

/** Registro de taxa de êxito enriquecido com o item, a guia, o motivo, a operadora e a resposta. */
export type PagamentoDetalhado = RegistroTaxaExito & {
  itemId: string | null;
  operadoraId: string | null;
  resultado: "pago" | "negado" | null;
  guiaNumero: string | null;
  codigoGlosa: string | null;
  /** Motivo em palavras, da tabela do domínio (o mesmo que a fila manda). */
  motivoGlosa: string | null;
};

/**
 * Histórico de pagamentos da clínica, na ordem em que foram registrados. A junção é
 * registro → recurso → item → lote (guia, operadora) e item → glosa (motivo); o que não for
 * encontrado vira null.
 */
export async function listarPagamentos(deps: {
  repos: RepositoryPorts;
}): Promise<Result<PagamentoDetalhado[], ErroApp>> {
  const lido = await protegido(async () => {
    const [pagamentos, recursos, lotes] = await Promise.all([
      deps.repos.pagamentos.listar(),
      deps.repos.recursos.listar(),
      deps.repos.lotes.listar(),
    ]);
    const recursoPorId = new Map(recursos.map((r) => [r.id, r]));
    const glosas = await Promise.all(
      pagamentos.map((p) => {
        const itemId = recursoPorId.get(p.recursoId)?.itemId;
        return itemId ? deps.repos.glosas.buscarPorItem(itemId) : Promise.resolve(null);
      }),
    );
    return { pagamentos, recursoPorId, lotes, glosas };
  });
  if (lido._tag === "erro") return lido;
  const { pagamentos, recursoPorId, lotes, glosas } = lido.valor;

  return ok(
    pagamentos.map((p, i) => {
      const recurso = recursoPorId.get(p.recursoId);
      const itemId = recurso?.itemId ?? null;
      const achado = itemId ? localizarItem(lotes, itemId) : undefined;
      return {
        ...p,
        itemId,
        operadoraId: achado?.lote.operadoraId ?? null,
        resultado: recurso?.resultado ?? null,
        guiaNumero: achado?.guia.numero ?? null,
        codigoGlosa: glosas[i]?.codigoGlosa ?? null,
        motivoGlosa: (() => {
          const c = glosas[i]?.codigoGlosa;
          return c ? (motivoDaGlosa(c) ?? null) : null;
        })(),
      };
    }),
  );
}
