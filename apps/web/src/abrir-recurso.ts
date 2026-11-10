import type { Cliente, ErroApi, Recurso } from "./api";

export type AberturaRecurso =
  | { ok: true; recursos: Recurso[]; selecionado: string | null }
  | { ok: false; erro: ErroApi };

type ClienteMinimo = Pick<Cliente, "recursos" | "gerarRecurso">;

/**
 * Carrega os recursos e, se veio um item da fila, abre o recurso dele: usa o que já
 * existe, senão gera. Tolera a corrida em que outra chamada gerou o mesmo recurso
 * antes (`recurso_ja_existe`): recarrega a lista e abre o existente.
 */
export async function abrirOuGerar(
  cliente: ClienteMinimo,
  itemId: string | null,
): Promise<AberturaRecurso> {
  const lista = await cliente.recursos();
  if (!lista.ok) return { ok: false, erro: lista.erro };
  const recursos = lista.dados.recursos;
  if (itemId === null) return { ok: true, recursos, selecionado: null };

  const existente = recursos.find((r) => r.itemId === itemId);
  if (existente) return { ok: true, recursos, selecionado: existente.id };

  const gerado = await cliente.gerarRecurso(itemId);
  if (gerado.ok) {
    return { ok: true, recursos: [...recursos, gerado.dados], selecionado: gerado.dados.id };
  }
  if (gerado.erro.tipo === "recurso_ja_existe") {
    const outra = await cliente.recursos();
    if (!outra.ok) return { ok: false, erro: outra.erro };
    const achado = outra.dados.recursos.find((r) => r.itemId === itemId);
    if (achado) return { ok: true, recursos: outra.dados.recursos, selecionado: achado.id };
  }
  return { ok: false, erro: gerado.erro };
}
