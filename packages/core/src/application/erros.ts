import { type Result, erro } from "../domain/result";

export type ErroApp =
  | { tipo: "contrato_nao_encontrado"; clinicaId: string; operadoraId: string }
  | { tipo: "lote_nao_encontrado"; loteId: string }
  | { tipo: "falha_port"; detalhe: string }
  | { tipo: "dominio"; detalhe: unknown };

/** Traduz exceção de port em Result (application não lança para erro esperado). */
export async function protegido<T>(fn: () => Promise<T>): Promise<Result<T, ErroApp>> {
  try {
    return { _tag: "ok", valor: await fn() };
  } catch (e) {
    return erro<ErroApp>({
      tipo: "falha_port",
      detalhe: e instanceof Error ? e.message : String(e),
    });
  }
}
