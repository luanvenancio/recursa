import type { Lote } from "../contracts";
import type { DadosSinteticos } from "./gerador";
import { criarRng } from "./rng";
import { serializarLoteXml } from "./xml-tiss";

export type ClasseEsperada = "valido" | "erro_schema" | "violacao_contrato";

export type ViolacaoEsperada = {
  regra: "prazo_envio" | "campo_obrigatorio";
  guiaNumero?: string;
  campo?: string;
};

export type RotuloLote = {
  loteId: string;
  esperado: ClasseEsperada;
  /** Nome da mutação aplicada (schema ou contrato). */
  mutacao?: string;
  /** Elemento XML que a mensagem do XSD deve citar (só erro_schema). */
  elemento?: string;
  /** Violações exatas que validarContrato deve devolver para o lote. */
  violacoes: ViolacaoEsperada[];
};

export type LoteRotulado = { lote: Lote; xml: string; rotulo: RotuloLote };

type MutacaoSchema = { nome: string; elemento: string; aplicar: (xml: string) => string };

const trocar = (xml: string, de: RegExp, para: string): string => {
  const novo = xml.replace(de, para);
  if (novo === xml) throw new Error("mutação não alterou o XML");
  return novo;
};

const MUTACOES_SCHEMA: MutacaoSchema[] = [
  {
    nome: "remover_campo_obrigatorio",
    elemento: "numeroGuiaPrestador",
    aplicar: (xml) => trocar(xml, /<ans:numeroGuiaPrestador>[^<]*<\/ans:numeroGuiaPrestador>/, ""),
  },
  {
    nome: "trocar_valor",
    elemento: "valorUnitario",
    aplicar: (xml) =>
      trocar(
        xml,
        /<ans:valorUnitario>[^<]*<\/ans:valorUnitario>/,
        "<ans:valorUnitario>abc</ans:valorUnitario>",
      ),
  },
  {
    nome: "versao_invalida",
    elemento: "Padrao",
    aplicar: (xml) =>
      trocar(xml, /<ans:Padrao>[^<]*<\/ans:Padrao>/, "<ans:Padrao>9.99.99</ans:Padrao>"),
  },
];

const MS_DIA = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Data de envio 5 dias depois do limite do contrato (competência + prazoEnvioDias). */
function dataAtrasada(lote: Lote, prazoEnvioDias: number): string {
  const [ano, mes] = lote.competencia.split("-").map(Number) as [number, number];
  const fimCompetencia = Date.UTC(ano, mes, 0);
  return iso(fimCompetencia + (prazoEnvioDias + 5) * MS_DIA);
}

type Plano = "valido" | "schema" | "prazo" | "campo";

/**
 * Injeta erros rotulados e determinísticos (por seed). Lotes 0..3 cobrem
 * valido/schema/prazo/campo; os demais sorteiam por pesos 50/25/25.
 */
export function injetarErros(dados: DadosSinteticos, seed: number): LoteRotulado[] {
  const rng = criarRng((seed ^ 0x9e3779b9) >>> 0);
  const fixos: Plano[] = ["valido", "schema", "prazo", "campo"];
  return dados.lotes.map((original, i) => {
    const plano: Plano =
      fixos[i] ??
      rng.ponderado<Plano>([
        ["valido", 50],
        ["schema", 25],
        ["prazo", 12],
        ["campo", 13],
      ]);
    const contrato = dados.contratos.find((c) => c.operadoraId === original.operadoraId);
    if (!contrato) throw new Error(`sem contrato para ${original.operadoraId}`);
    const base = { loteId: original.id };

    if (plano === "valido") {
      const xml = serializarLoteXml(dados, original);
      return { lote: original, xml, rotulo: { ...base, esperado: "valido", violacoes: [] } };
    }
    if (plano === "schema") {
      const m = MUTACOES_SCHEMA[rng.inteiro(0, MUTACOES_SCHEMA.length - 1)] as MutacaoSchema;
      const xml = m.aplicar(serializarLoteXml(dados, original));
      return {
        lote: original,
        xml,
        rotulo: {
          ...base,
          esperado: "erro_schema",
          mutacao: m.nome,
          elemento: m.elemento,
          violacoes: [],
        },
      };
    }
    if (plano === "prazo") {
      const lote: Lote = {
        ...original,
        dataEnvio: dataAtrasada(original, contrato.prazoEnvioDias),
      };
      return {
        lote,
        xml: serializarLoteXml(dados, lote),
        rotulo: {
          ...base,
          esperado: "violacao_contrato",
          mutacao: "prazo_vencido",
          violacoes: [{ regra: "prazo_envio" }],
        },
      };
    }
    const quantas = Math.min(rng.inteiro(1, 3), original.guias.length);
    const alvos = new Set<number>();
    while (alvos.size < quantas) alvos.add(rng.inteiro(0, original.guias.length - 1));
    const lote: Lote = {
      ...original,
      guias: original.guias.map((g, idx) => {
        if (!alvos.has(idx)) return g;
        const { indicacaoClinica: _removido, ...resto } = g.campos ?? {};
        return { ...g, campos: resto };
      }),
    };
    return {
      lote,
      xml: serializarLoteXml(dados, lote),
      rotulo: {
        ...base,
        esperado: "violacao_contrato",
        mutacao: "campo_obrigatorio_ausente",
        violacoes: [...alvos]
          .sort((a, b) => a - b)
          .map((idx) => ({
            regra: "campo_obrigatorio" as const,
            guiaNumero: (original.guias[idx] as { numero: string }).numero,
            campo: "indicacaoClinica",
          })),
      },
    };
  });
}
