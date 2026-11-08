import type { Glosa, ItemDemonstrativo } from "../contracts";
import { type ItemConciliado, conciliar } from "../domain/conciliacao/conciliar";
import { derivarGlosas } from "../domain/conciliacao/derivar-glosas";
import { type Result, erro, ok } from "../domain/result";
import type { RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";

/** Concilia o lote com o demonstrativo e persiste as glosas (parcial e integral). */
export async function conciliarLote(
  deps: { repos: RepositoryPorts },
  entrada: { loteId: string; demonstrativo: readonly ItemDemonstrativo[] },
): Promise<Result<{ itens: ItemConciliado[]; glosas: Glosa[] }, ErroApp>> {
  const lote = await protegido(() => deps.repos.lotes.buscar(entrada.loteId));
  if (lote._tag === "erro") return lote;
  if (!lote.valor) return erro({ tipo: "lote_nao_encontrado", loteId: entrada.loteId });

  const r = conciliar(lote.valor, entrada.demonstrativo);
  if (r._tag === "erro") return erro({ tipo: "dominio", detalhe: r.erro });

  const glosas = derivarGlosas(r.valor);
  const salvo = await protegido(() => deps.repos.glosas.salvar(entrada.loteId, glosas));
  if (salvo._tag === "erro") return salvo;
  return ok({ itens: r.valor, glosas });
}
