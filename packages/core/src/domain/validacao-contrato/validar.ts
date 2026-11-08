import type { Contrato, Lote } from "../../contracts";
import { type Result, erro, ok } from "../result";

export type Violacao = {
  regra: "prazo_envio" | "campo_obrigatorio";
  /** Ausente quando a regra é do lote inteiro (prazo_envio). */
  guiaNumero?: string;
  campo?: string;
  detalhe: string;
};

export type ErroValidacao =
  | { tipo: "contrato_incompativel"; detalhe: string }
  | { tipo: "data_invalida"; valor: string };

const MS_DIA = 86_400_000;

/** Dia absoluto (UTC) de uma data ISO AAAA-MM-DD, ou null se inválida. Sem relógio. */
export const diaAbsoluto = (iso: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(ano, mes - 1, dia);
  const d = new Date(t);
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
    return null;
  }
  return t / MS_DIA;
};

/** Último dia (absoluto) da competência AAAA-MM, ou null se inválida. */
const ultimoDiaCompetencia = (competencia: string): number | null => {
  const m = /^(\d{4})-(\d{2})$/.exec(competencia);
  if (!m) return null;
  const [ano, mes] = [Number(m[1]), Number(m[2])];
  if (mes < 1 || mes > 12) return null;
  return Date.UTC(ano, mes, 0) / MS_DIA;
};

export function validarContrato(lote: Lote, contrato: Contrato): Result<Violacao[], ErroValidacao> {
  if (lote.clinicaId !== contrato.clinicaId || lote.operadoraId !== contrato.operadoraId) {
    return erro({
      tipo: "contrato_incompativel",
      detalhe: `lote ${lote.clinicaId}/${lote.operadoraId} x contrato ${contrato.clinicaId}/${contrato.operadoraId}`,
    });
  }
  const envio = diaAbsoluto(lote.dataEnvio);
  if (envio === null) return erro({ tipo: "data_invalida", valor: lote.dataEnvio });
  const fimCompetencia = ultimoDiaCompetencia(lote.competencia);
  if (fimCompetencia === null) return erro({ tipo: "data_invalida", valor: lote.competencia });

  const violacoes: Violacao[] = [];
  const limite = fimCompetencia + contrato.prazoEnvioDias;
  if (envio > limite) {
    violacoes.push({
      regra: "prazo_envio",
      detalhe: `envio em ${lote.dataEnvio} excede o prazo de ${contrato.prazoEnvioDias} dias após a competência ${lote.competencia}`,
    });
  }
  for (const guia of lote.guias) {
    for (const campo of contrato.camposObrigatorios) {
      const valor =
        guia.campos && Object.hasOwn(guia.campos, campo) ? guia.campos[campo] : undefined;
      if (typeof valor !== "string" || !valor.trim()) {
        violacoes.push({
          regra: "campo_obrigatorio",
          guiaNumero: guia.numero,
          campo,
          detalhe: `campo obrigatório ${campo} ausente ou vazio na guia ${guia.numero}`,
        });
      }
    }
  }
  return ok(violacoes);
}
