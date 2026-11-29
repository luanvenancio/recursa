import type { Recurso, Segmento, StatusRecurso } from "../contracts";
import { reprovadas } from "../domain/checagens/checagens";
import {
  afirmacoesDasFontes,
  montarXmlRecurso,
  validarJustificativa,
} from "../domain/justificativa/justificativa";
import { type Result, erro, ok } from "../domain/result";
import type {
  Clock,
  OperadoraPort,
  PaymentPort,
  RegistroTaxaExito,
  RepositoryPorts,
} from "../ports";
import { avaliarRecurso } from "./checagens-recurso";
import { type ErroApp, protegido } from "./erros";
import { localizarItem } from "./localizar";

async function carregar(
  repos: RepositoryPorts,
  recursoId: string,
  esperado: StatusRecurso,
): Promise<Result<Recurso, ErroApp>> {
  const r = await protegido(() => repos.recursos.buscar(recursoId));
  if (r._tag === "erro") return r;
  if (!r.valor) return erro({ tipo: "recurso_nao_encontrado", recursoId });
  if (r.valor.status !== esperado) {
    return erro({ tipo: "estado_invalido", recursoId, status: r.valor.status, esperado });
  }
  return ok(r.valor);
}

/**
 * A faturista aprova explicitamente: rascunho → aprovado. Com `justificativa`, o que ela
 * editou passa pelas regras do domínio (um parágrafo, até o limite, cada trecho de fato ligado
 * a um fato real) e vira a carta, as afirmações e o XML: o que se envia é o que ela aprovou.
 */
export async function aprovarRecurso(
  deps: { repos: RepositoryPorts },
  entrada: { recursoId: string; justificativa?: readonly Segmento[] },
): Promise<Result<Recurso, ErroApp>> {
  const r = await carregar(deps.repos, entrada.recursoId, "rascunho");
  if (r._tag === "erro") return r;
  let aprovado: Recurso = { ...r.valor, status: "aprovado" };
  if (entrada.justificativa) {
    const fatos = r.valor.fatos ?? [];
    const v = validarJustificativa(entrada.justificativa, fatos);
    if (v._tag === "erro") {
      return erro({ tipo: "justificativa_invalida", recursoId: r.valor.id, problema: v.erro });
    }
    const glosa = fatos.find((f) => f.id.startsWith("fato:glosa:"));
    aprovado = {
      ...aprovado,
      justificativa: [...entrada.justificativa],
      numerosSemFonte: v.valor.numerosSemFonte,
      carta: v.valor.texto,
      afirmacoes: afirmacoesDasFontes(v.valor.fontes, fatos),
      xml: montarXmlRecurso({
        glosa: glosa?.dados
          ? {
              fonteId: glosa.id,
              codigo: String(glosa.dados.codigoGlosa),
              valor: Number(glosa.dados.valorGlosado),
            }
          : undefined,
        texto: v.valor.texto,
        fontes: v.valor.fontes,
      }),
    };
  }
  const salvo = await protegido(() => deps.repos.recursos.salvar(aprovado));
  if (salvo._tag === "erro") return salvo;
  return ok(aprovado);
}

/**
 * "Envio" simulado de recurso aprovado: a operadora (simulada) responde na hora, o
 * recurso vira `respondido` e a taxa de êxito é registrada sobre o valor pago, com a
 * taxa do contrato clínica-operadora. Tudo é calculado antes de gravar. Recurso reprovado em
 * alguma checagem (prazo, valor, justificativa, chaves, limite do contrato) não sai.
 */
export async function enviarRecurso(
  deps: { repos: RepositoryPorts; clock: Clock; operadora: OperadoraPort; payment: PaymentPort },
  entrada: { recursoId: string },
): Promise<Result<{ recurso: Recurso; registro: RegistroTaxaExito }, ErroApp>> {
  const r = await carregar(deps.repos, entrada.recursoId, "aprovado");
  if (r._tag === "erro") return r;
  const recurso = r.valor;

  const checagens = await avaliarRecurso(deps, recurso);
  if (checagens._tag === "erro") return checagens;
  const falhas = reprovadas(checagens.valor);
  if (falhas.length > 0) return erro({ tipo: "checagem_reprovada", recursoId: recurso.id, falhas });

  const glosa = await protegido(() => deps.repos.glosas.buscarPorItem(recurso.itemId));
  if (glosa._tag === "erro") return glosa;
  if (!glosa.valor) return erro({ tipo: "glosa_nao_encontrada", itemId: recurso.itemId });
  const glosaDoItem = glosa.valor;

  const lotes = await protegido(() => deps.repos.lotes.listar());
  if (lotes._tag === "erro") return lotes;
  const achado = localizarItem(lotes.valor, recurso.itemId);
  if (!achado) return erro({ tipo: "glosa_nao_encontrada", itemId: recurso.itemId });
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
  const taxaExito = contrato.valor.taxaExito;

  const decisao = await protegido(() =>
    deps.operadora.decidirRecurso({ recursoId: recurso.id, glosa: glosaDoItem }),
  );
  if (decisao._tag === "erro") return decisao;
  const registro = await protegido(() =>
    deps.payment.registrarTaxaExito({
      recursoId: recurso.id,
      valorPago: decisao.valor.valorPago,
      taxaExito,
    }),
  );
  if (registro._tag === "erro") return registro;
  const registrado: RegistroTaxaExito = { ...registro.valor, pagoEm: deps.clock.hoje() };

  const respondido: Recurso = {
    ...recurso,
    status: "respondido",
    resultado: decisao.valor.resultado,
    valorPago: decisao.valor.valorPago,
  };
  const s1 = await protegido(() => deps.repos.recursos.salvar(respondido));
  if (s1._tag === "erro") return s1;
  const s2 = await protegido(() => deps.repos.pagamentos.salvar(registrado));
  if (s2._tag === "erro") return s2;
  return ok({ recurso: respondido, registro: registrado });
}
