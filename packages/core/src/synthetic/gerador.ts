import type { Centavos, Contrato, ItemDemonstrativo, ItemFaturado, Lote } from "../contracts";
import { PERFIS_PUBLICOS, type PerfilPublico } from "./regras-publicas";
import { type Rng, criarRng } from "./rng";

export type CategoriaGabarito =
  | "pago_integral"
  | "pago_parcial"
  | "glosado_integral"
  | "nao_encontrado";

export type Distribuicao = {
  /** Pesos relativos das categorias do demonstrativo. */
  categorias: Record<CategoriaGabarito, number>;
  /** Pesos relativos dos códigos de glosa ANS usados nesta operadora. */
  motivos: Record<string, number>;
};

export type GabaritoConciliacao = {
  loteId: string;
  itemId: string;
  categoria: CategoriaGabarito;
  valorGlosado: Centavos;
  codigoGlosa?: string;
};

export type DadosSinteticos = {
  clinica: { id: string; nome: string };
  operadoras: { id: string; nome: string; registroANS: string }[];
  contratos: Contrato[];
  lotes: Lote[];
  demonstrativos: { loteId: string; itens: ItemDemonstrativo[] }[];
  gabarito: { conciliacao: GabaritoConciliacao[] };
};

export type OpcoesGeracao = {
  /** Uma distribuição por operadora (na ordem); omitidas usam as padrão. */
  distribuicoes?: Distribuicao[];
};

const NOMES = ["Alfa", "Beta", "Gama"];
const COMPETENCIAS = ["2026-08", "2026-09", "2026-10"];
const PROCEDIMENTOS = ["10101012", "20101015", "30101018", "40301010", "40302017", "50001012"];

const DISTRIBUICOES_PADRAO: Distribuicao[] = [
  {
    categorias: { pago_integral: 60, pago_parcial: 15, glosado_integral: 15, nao_encontrado: 10 },
    motivos: { "1801": 5, "1705": 3, "1001": 2 },
  },
  {
    categorias: { pago_integral: 45, pago_parcial: 20, glosado_integral: 25, nao_encontrado: 10 },
    motivos: { "1705": 5, "1301": 3, "1801": 2 },
  },
  {
    categorias: { pago_integral: 50, pago_parcial: 10, glosado_integral: 30, nao_encontrado: 10 },
    motivos: { "1001": 5, "1801": 3, "1301": 2 },
  },
];

const pad = (n: number, tam = 2) => String(n).padStart(tam, "0");

function gerarLote(
  rng: Rng,
  opId: string,
  registroANS: string,
  indice: number,
  dist: Distribuicao,
  forcarGlosa: boolean,
): { lote: Lote; itens: ItemDemonstrativo[]; gabarito: GabaritoConciliacao[] } {
  const loteId = `${opId}-lote${indice + 1}`;
  const competencia = COMPETENCIAS[indice % COMPETENCIAS.length] as string;
  const [ano, mes] = competencia.split("-").map(Number) as [number, number];
  const envio = new Date(Date.UTC(ano, mes, rng.inteiro(5, 20))); // mês seguinte, dia 5-20
  const dataEnvio = `${envio.getUTCFullYear()}-${pad(envio.getUTCMonth() + 1)}-${pad(envio.getUTCDate())}`;

  const lote: Lote = {
    id: loteId,
    clinicaId: "clinica-sint",
    operadoraId: opId,
    competencia,
    dataEnvio,
    guias: [],
  };
  const itens: ItemDemonstrativo[] = [];
  const gabarito: GabaritoConciliacao[] = [];
  const categorias = Object.entries(dist.categorias) as [CategoriaGabarito, number][];
  const motivos = Object.entries(dist.motivos);

  const totalGuias = rng.inteiro(20, 40);
  for (let g = 0; g < totalGuias; g++) {
    const numero = `${loteId}-G${pad(g + 1, 3)}`;
    const embaralhados = [...PROCEDIMENTOS];
    for (let i = embaralhados.length - 1; i > 0; i--) {
      const j = rng.inteiro(0, i);
      [embaralhados[i], embaralhados[j]] = [embaralhados[j] as string, embaralhados[i] as string];
    }
    const procs = embaralhados.slice(0, rng.inteiro(1, 3));
    const guiaItens: ItemFaturado[] = procs.map((codigoProcedimento, i) => ({
      id: `${numero}-I${i + 1}`,
      guiaNumero: numero,
      codigoProcedimento,
      valorFaturado: rng.inteiro(50, 800) * 100,
    }));
    lote.guias.push({
      numero,
      itens: guiaItens,
      campos: {
        numeroCarteira: `SINT-${pad(rng.inteiro(0, 99999), 5)}`,
        registroANS,
        indicacaoClinica: "Indicação clínica sintética",
      },
    });

    for (const item of guiaItens) {
      const categoria =
        forcarGlosa && g === 0 && item === guiaItens[0]
          ? "glosado_integral"
          : rng.ponderado(categorias);
      const base = { loteId, itemId: item.id };
      if (categoria === "nao_encontrado") {
        gabarito.push({ ...base, categoria, valorGlosado: 0 });
        continue;
      }
      const dem = { guiaNumero: numero, codigoProcedimento: item.codigoProcedimento };
      if (categoria === "pago_integral") {
        itens.push({ ...dem, valorPago: item.valorFaturado });
        gabarito.push({ ...base, categoria, valorGlosado: 0 });
        continue;
      }
      const codigoGlosa = rng.ponderado(motivos);
      const valorPago =
        categoria === "glosado_integral"
          ? 0
          : Math.floor(
              (item.valorFaturado *
                rng.ponderado([
                  [0.5, 1],
                  [0.7, 1],
                ] as const)) /
                100,
            ) * 100;
      itens.push({ ...dem, valorPago, codigoGlosa });
      gabarito.push({
        ...base,
        categoria,
        valorGlosado: item.valorFaturado - valorPago,
        codigoGlosa,
      });
    }
  }
  return { lote, itens, gabarito };
}

/** Gerador puro e determinístico: mesma seed (e opções) → mesmos dados e gabarito. */
export function gerarDados(seed: number, opcoes: OpcoesGeracao = {}): DadosSinteticos {
  const rng = criarRng(seed);
  const dados: DadosSinteticos = {
    clinica: { id: "clinica-sint", nome: "Clínica Modelo (SINTÉTICO)" },
    operadoras: [],
    contratos: [],
    lotes: [],
    demonstrativos: [],
    gabarito: { conciliacao: [] },
  };

  NOMES.forEach((nome, i) => {
    const id = `op-${nome.toLowerCase()}`;
    const registroANS = `9999${pad(i + 1)}`;
    const dist = opcoes.distribuicoes?.[i] ?? (DISTRIBUICOES_PADRAO[i] as Distribuicao);
    dados.operadoras.push({ id, nome: `Operadora ${nome} (SINTÉTICO)`, registroANS });
    // A operadora é sintética; prazo, canal e limites do recurso vêm de um manual público.
    const perfil = PERFIS_PUBLICOS[i % PERFIS_PUBLICOS.length] as PerfilPublico;
    const prazoEnvioDias = 30 + 10 * rng.inteiro(0, 3);
    // O sorteio acontece sempre, para a sequência do rng não depender do perfil.
    const prazoSorteado = [30, 45, 60][rng.inteiro(0, 2)] as number;
    const prazoRecursoDias = perfil.prazoRecursoDias ?? prazoSorteado;
    dados.contratos.push({
      clinicaId: dados.clinica.id,
      operadoraId: id,
      prazoEnvioDias,
      prazoRecursoDias,
      taxaExito: rng.inteiro(10, 25) / 100,
      camposObrigatorios: ["numeroCarteira", "registroANS", "indicacaoClinica"],
      clausulas: [
        {
          id: `${id}-prazo`,
          texto: perfil.clausulaPrazo(prazoRecursoDias),
          fonte: perfil.fontePrazo,
        },
        (() => {
          // O texto nomeia os códigos que a cláusula cobre, para não prometer um motivo
          // (ex.: "cobertura") que a glosa citada não tem.
          const codigos = Object.keys(dist.motivos).slice(0, 2);
          return {
            id: `${id}-recorrivel`,
            texto: `Glosas de código ${codigos.join(" e ")} são passíveis de recurso.`,
            codigosGlosa: codigos,
          };
        })(),
      ],
      regrasRecurso: perfil.regras,
    });
    for (let l = 0; l < rng.inteiro(2, 3); l++) {
      const r = gerarLote(rng, id, registroANS, l, dist, l === 0);
      dados.lotes.push(r.lote);
      dados.demonstrativos.push({ loteId: r.lote.id, itens: r.itens });
      dados.gabarito.conciliacao.push(...r.gabarito);
    }
  });
  return dados;
}
