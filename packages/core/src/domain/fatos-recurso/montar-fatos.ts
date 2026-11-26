import type { Contrato, Glosa, Guia, ItemFaturado, Lote } from "../../contracts";
import { type Result, erro, ok } from "../result";
import type { Violacao } from "../validacao-contrato/validar";
import { motivoDaGlosa } from "./motivos-glosa";

export type TipoFonte = "fato" | "regra" | "clausula";

/** Algo que o recurso pode citar. O LLM só redige; nunca cria fatos. */
export type FatoCitavel = {
  tipo: TipoFonte;
  id: string;
  descricao: string;
  dados: Record<string, string | number>;
};

export type EntradaFatos = {
  lote: Lote;
  guia: Guia;
  item: ItemFaturado;
  glosa: Glosa;
  contrato: Contrato;
  /** Violações já calculadas por validarContrato para este lote. */
  violacoes: readonly Violacao[];
};

export type ConjuntoFatos = {
  fatos: FatoCitavel[];
  existe: (tipo: TipoFonte, id: string) => boolean;
};

export type ErroFatos = { tipo: "entrada_inconsistente"; detalhe: string };

export function montarFatos(e: EntradaFatos): Result<ConjuntoFatos, ErroFatos> {
  const { lote, guia, item, glosa, contrato } = e;
  const inconsistente = (detalhe: string) =>
    erro<ErroFatos>({ tipo: "entrada_inconsistente", detalhe });
  if (glosa.itemId !== item.id) return inconsistente("glosa não pertence ao item");
  if (item.guiaNumero !== guia.numero || glosa.guiaNumero !== guia.numero) {
    return inconsistente("item/glosa fora da guia");
  }
  if (!lote.guias.some((g) => g.numero === guia.numero)) {
    return inconsistente("guia fora do lote");
  }
  if (lote.clinicaId !== contrato.clinicaId || lote.operadoraId !== contrato.operadoraId) {
    return inconsistente("contrato de outra clínica/operadora");
  }

  const motivo = motivoDaGlosa(glosa.codigoGlosa);
  const fatos: FatoCitavel[] = [
    {
      tipo: "fato",
      id: `fato:guia:${guia.numero}`,
      descricao: `Guia ${guia.numero} do lote ${lote.id}`,
      dados: { guiaNumero: guia.numero, loteId: lote.id, competencia: lote.competencia },
    },
    {
      tipo: "fato",
      id: `fato:item:${item.id}`,
      descricao: `Item ${item.id} (procedimento ${item.codigoProcedimento})`,
      dados: {
        itemId: item.id,
        codigoProcedimento: item.codigoProcedimento,
        valorFaturado: item.valorFaturado,
      },
    },
    {
      tipo: "fato",
      id: `fato:glosa:${item.id}`,
      descricao: `Glosa ${glosa.codigoGlosa} sobre o item ${item.id}`,
      dados: {
        codigoGlosa: glosa.codigoGlosa,
        ...(motivo ? { motivoGlosa: motivo } : {}),
        valorGlosado: glosa.valorGlosado,
        valorFaturado: item.valorFaturado,
        // A conciliação define glosado = faturado − pago; o fato traz as três pontas da conta.
        valorPagoDemonstrativo: item.valorFaturado - glosa.valorGlosado,
      },
    },
  ];

  for (const v of e.violacoes) {
    if (v.regra === "prazo_envio") {
      fatos.push({
        tipo: "regra",
        id: `regra:prazo_envio:${lote.id}`,
        descricao: v.detalhe,
        dados: { regra: v.regra, loteId: lote.id },
      });
    } else if (v.guiaNumero === guia.numero && v.campo !== undefined) {
      fatos.push({
        tipo: "regra",
        id: `regra:${v.regra}:${guia.numero}:${v.campo}`,
        descricao: v.detalhe,
        dados: { regra: v.regra, guiaNumero: guia.numero, campo: v.campo },
      });
    }
  }

  for (const c of contrato.clausulas) {
    if (c.codigosGlosa === undefined || c.codigosGlosa.includes(glosa.codigoGlosa)) {
      fatos.push({
        tipo: "clausula",
        id: `clausula:${c.id}`,
        descricao: c.texto,
        // "codigo": a cláusula nomeia este código de glosa; "geral": vale para qualquer glosa.
        dados: {
          clausulaId: c.id,
          abrangencia: c.codigosGlosa === undefined ? "geral" : "codigo",
          // Cláusula espelhada de manual público: a tela pode mostrar de onde a regra veio.
          ...(c.fonte
            ? {
                fonteDocumento: c.fonte.documento,
                fonteEmissor: c.fonte.emissor,
                fonteUrl: c.fonte.url,
                fontePagina: c.fonte.pagina,
                fonteTrecho: c.fonte.trecho,
              }
            : {}),
        },
      });
    }
  }

  const chaves = new Set(fatos.map((f) => `${f.tipo}|${f.id}`));
  return ok({ fatos, existe: (tipo, id) => chaves.has(`${tipo}|${id}`) });
}
