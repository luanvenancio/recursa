import { type Recurso, recursoLlmSaidaSchema } from "../contracts";
import { fontesInexistentes } from "../domain/fatos-recurso/fontes";
import { montarFatos } from "../domain/fatos-recurso/montar-fatos";
import { fontesCitadas } from "../domain/justificativa/justificativa";
import { type Result, erro, ok } from "../domain/result";
import { validarContrato } from "../domain/validacao-contrato/validar";
import type { LlmPort, RepositoryPorts } from "../ports";
import { type ErroApp, protegido } from "./erros";
import { localizarItem } from "./localizar";

/**
 * Gera o recurso de uma glosa: monta os fatos citáveis (domínio), pede ao LLM só a
 * redação, valida a saída (Zod + fontes existentes) e grava como rascunho.
 */
export async function gerarRecurso(
  deps: { repos: RepositoryPorts; llm: LlmPort },
  entrada: { itemId: string },
): Promise<Result<Recurso, ErroApp>> {
  const { itemId } = entrada;
  const glosa = await protegido(() => deps.repos.glosas.buscarPorItem(itemId));
  if (glosa._tag === "erro") return glosa;
  if (!glosa.valor) return erro({ tipo: "glosa_nao_encontrada", itemId });

  const lotes = await protegido(() => deps.repos.lotes.listar());
  if (lotes._tag === "erro") return lotes;
  const achado = localizarItem(lotes.valor, itemId);
  if (!achado) return erro({ tipo: "glosa_nao_encontrada", itemId });
  const { lote, guia, item } = achado;
  const glosaDoItem = glosa.valor;

  const existentes = await protegido(() => deps.repos.recursos.listar());
  if (existentes._tag === "erro") return existentes;
  if (existentes.valor.some((r) => r.itemId === itemId)) {
    return erro({ tipo: "recurso_ja_existe", itemId });
  }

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

  const violacoes = validarContrato(lote, contrato.valor);
  if (violacoes._tag === "erro") return erro({ tipo: "dominio", detalhe: violacoes.erro });
  const fatos = montarFatos({
    lote,
    guia,
    item,
    glosa: glosaDoItem,
    contrato: contrato.valor,
    violacoes: violacoes.valor,
  });
  if (fatos._tag === "erro") return erro({ tipo: "dominio", detalhe: fatos.erro });

  const bruta = await protegido(() =>
    deps.llm.redigirRecurso({
      glosa: glosaDoItem,
      fatos: fatos.valor.fatos,
    }),
  );
  if (bruta._tag === "erro") return bruta;
  const saida = recursoLlmSaidaSchema.safeParse(bruta.valor);
  if (!saida.success) {
    return erro({ tipo: "saida_llm_invalida", detalhe: saida.error.message });
  }
  const ausentes = fontesInexistentes(saida.data.afirmacoes, fatos.valor.existe);
  if (ausentes.length > 0) return erro({ tipo: "fonte_inexistente", fontes: ausentes });
  const citadas = fontesCitadas(saida.data.justificativa, fatos.valor.fatos);
  const refsAusentes = saida.data.justificativa.flatMap((s) =>
    s.tipo === "ref" && !citadas.some((f) => f.id === s.fonteId)
      ? [{ tipo: "fato", id: s.fonteId }]
      : [],
  );
  if (refsAusentes.length > 0) return erro({ tipo: "fonte_inexistente", fontes: refsAusentes });

  const recurso: Recurso = {
    id: `rec-${itemId}`,
    itemId,
    status: "rascunho",
    carta: saida.data.carta,
    xml: saida.data.xml,
    afirmacoes: saida.data.afirmacoes,
    justificativa: saida.data.justificativa,
    fatos: fatos.valor.fatos.map(({ tipo, id, descricao, dados }) => ({
      tipo,
      id,
      descricao,
      dados,
    })),
  };
  const salvo = await protegido(() => deps.repos.recursos.salvar(recurso));
  if (salvo._tag === "erro") return salvo;
  return ok(recurso);
}
