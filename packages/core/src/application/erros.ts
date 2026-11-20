import type { Checagem } from "../domain/checagens/checagens";
import type { ErroJustificativa } from "../domain/justificativa/justificativa";
import { type Result, erro } from "../domain/result";

export type ErroApp =
  | { tipo: "contrato_nao_encontrado"; clinicaId: string; operadoraId: string }
  | { tipo: "lote_nao_encontrado"; loteId: string }
  | { tipo: "glosa_nao_encontrada"; itemId: string }
  | { tipo: "operadora_desconhecida"; registroANS: string }
  | { tipo: "lote_ja_existe"; loteId: string }
  | { tipo: "recurso_ja_existe"; itemId: string }
  | { tipo: "recurso_nao_encontrado"; recursoId: string }
  | { tipo: "estado_invalido"; recursoId: string; status: string; esperado: string }
  | { tipo: "saida_llm_invalida"; detalhe: string }
  | { tipo: "fonte_inexistente"; fontes: { tipo: string; id: string }[] }
  | { tipo: "justificativa_invalida"; recursoId: string; problema: ErroJustificativa }
  | { tipo: "checagem_reprovada"; recursoId: string; falhas: Checagem[] }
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
