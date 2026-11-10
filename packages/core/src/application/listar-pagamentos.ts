import { type Result, ok } from "../domain/result";
import type { RegistroTaxaExito, RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";
import { localizarItem } from "./localizar";

/** Registro de taxa de êxito enriquecido com o item, a operadora e a resposta dela. */
export type PagamentoDetalhado = RegistroTaxaExito & {
  itemId: string | null;
  operadoraId: string | null;
  resultado: "pago" | "negado" | null;
};

/**
 * Histórico de pagamentos da clínica, na ordem em que foram registrados. A junção é
 * registro → recurso → item → lote → operadora; o que não for encontrado vira null.
 */
export async function listarPagamentos(deps: {
  repos: RepositoryPorts;
}): Promise<Result<PagamentoDetalhado[], ErroApp>> {
  const lido = await protegido(async () => ({
    pagamentos: await deps.repos.pagamentos.listar(),
    recursos: await deps.repos.recursos.listar(),
    lotes: await deps.repos.lotes.listar(),
  }));
  if (lido._tag === "erro") return lido;
  const { pagamentos, recursos, lotes } = lido.valor;

  const recursoPorId = new Map(recursos.map((r) => [r.id, r]));
  return ok(
    pagamentos.map((p) => {
      const recurso = recursoPorId.get(p.recursoId);
      const itemId = recurso?.itemId ?? null;
      const achado = itemId ? localizarItem(lotes, itemId) : undefined;
      return {
        ...p,
        itemId,
        operadoraId: achado?.lote.operadoraId ?? null,
        resultado: recurso?.resultado ?? null,
      };
    }),
  );
}
