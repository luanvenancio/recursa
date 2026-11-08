import { type Result, erro, ok } from "../result";
import { diaAbsoluto } from "../validacao-contrato/validar";

export type ErroPrazo = { tipo: "data_invalida"; valor: string };

/**
 * Dias que restam do prazo de recurso: prazoDias − dias decorridos desde
 * `dataBase`. 0 no último dia; negativo = prazo vencido. Datas ISO AAAA-MM-DD.
 */
export function diasRestantes(
  dataBase: string,
  hoje: string,
  prazoDias: number,
): Result<number, ErroPrazo> {
  const base = diaAbsoluto(dataBase);
  if (base === null) return erro({ tipo: "data_invalida", valor: dataBase });
  const agora = diaAbsoluto(hoje);
  if (agora === null) return erro({ tipo: "data_invalida", valor: hoje });
  return ok(prazoDias - (agora - base));
}
