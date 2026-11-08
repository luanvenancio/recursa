import type { Afirmacao, Fonte } from "../../contracts";

/**
 * Fontes citadas que NÃO existem no conjunto de fatos montado pelo domínio.
 * Vazio = nenhuma afirmação cita fato inventado.
 */
export function fontesInexistentes(
  afirmacoes: readonly Afirmacao[],
  existe: (tipo: Fonte["tipo"], id: string) => boolean,
): Fonte[] {
  return afirmacoes.flatMap((a) => a.fontes.filter((f) => !existe(f.tipo, f.id)));
}
