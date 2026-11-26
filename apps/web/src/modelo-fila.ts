import { motivoDe } from "./lab/motivos";
import { nomeOperadora } from "./operadoras";
import type { Fila, ItemFila, ResumoFila } from "./api";

export type NivelUrgencia = "alta" | "media" | "baixa" | "expirado";
export type LinhaFila = {
  posicao: number;
  itemId: string;
  operadoraId: string;
  operadora: string;
  guia: string;
  codigoGlosa: string;
  valor: string;
  /** Valor glosado em centavos (para somar; `valor` é só para exibir). */
  valorCentavos: number;
  chance: string;
  score: string;
  diasRestantes: number;
  urgencia: { nivel: NivelUrgencia; rotulo: string };
  retorno: string;
  recomendacao: "vale" | "nao_compensa";
};
export type ModeloResumo = {
  /** "R$ X em N glosas vencem em até 7 dias" (fato do contrato). */
  vencendo: { itens: number; valor: string; janelaDias: number };
  /** Estimativa: soma de valor × chance do que vale recorrer. */
  estimativa: string;
  corte: number;
  vale: { itens: number; valor: string };
  naoCompensa: { itens: number; valor: string };
};
export type ModeloFila = {
  ativa: LinhaFila[];
  expirados: LinhaFila[];
  resumo: ModeloResumo;
};

/** Centavos → "R$ 1.234,56" (sem depender de Intl/ICU). */
export function formatarReais(centavos: number): string {
  const sinal = centavos < 0 ? "-" : "";
  const abs = Math.abs(Math.round(centavos));
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(abs % 100).padStart(2, "0")}`;
}

/** "op-alfa" → "Vértice Saúde" (nomes fictícios em operadoras.tsx). */
export const rotuloOperadora = (id: string): string => nomeOperadora(id);

const plural = (n: number) => (n === 1 ? "dia" : "dias");

function urgencia(dias: number): LinhaFila["urgencia"] {
  if (dias < 0) {
    return { nivel: "expirado", rotulo: `prazo vencido há ${-dias} ${plural(-dias)}` };
  }
  if (dias === 0) return { nivel: "alta", rotulo: "vence hoje" };
  const nivel = dias <= 7 ? "alta" : dias <= 20 ? "media" : "baixa";
  return { nivel, rotulo: `vence em ${dias} ${plural(dias)}` };
}

const linha = (i: ItemFila, n: number): LinhaFila => ({
  posicao: n + 1,
  itemId: i.itemId,
  operadoraId: i.operadoraId,
  operadora: rotuloOperadora(i.operadoraId),
  guia: i.guiaNumero,
  codigoGlosa: i.codigoGlosa,
  valor: formatarReais(i.valorGlosado),
  valorCentavos: i.valorGlosado,
  chance: `${Math.round(i.chance * 100)}%`,
  score: i.score.toLocaleString("pt-BR", { maximumFractionDigits: 0 }),
  diasRestantes: i.diasRestantes,
  urgencia: urgencia(i.diasRestantes),
  retorno: formatarReais(i.retornoEsperado),
  recomendacao: i.recomendacao,
});

const resumo = (r: ResumoFila): ModeloResumo => ({
  vencendo: {
    itens: r.vencendo.itens,
    valor: formatarReais(r.vencendo.valor),
    janelaDias: r.janelaDias,
  },
  estimativa: formatarReais(r.estimativa),
  corte: r.corte,
  vale: { itens: r.vale.itens, valor: formatarReais(r.vale.valor) },
  naoCompensa: { itens: r.naoCompensa.itens, valor: formatarReais(r.naoCompensa.valor) },
});

export type ResumoOperadora = { id: string; rotulo: string; itens: number; valor: string };

/** Itens e valor glosado por operadora, na ordem em que cada uma aparece na fila. */
export function resumoPorOperadora(linhas: readonly LinhaFila[]): ResumoOperadora[] {
  const por = new Map<string, { rotulo: string; itens: number; centavos: number }>();
  for (const l of linhas) {
    const atual = por.get(l.operadoraId) ?? { rotulo: l.operadora, itens: 0, centavos: 0 };
    por.set(l.operadoraId, {
      rotulo: atual.rotulo,
      itens: atual.itens + 1,
      centavos: atual.centavos + l.valorCentavos,
    });
  }
  return [...por].map(([id, r]) => ({
    id,
    rotulo: r.rotulo,
    itens: r.itens,
    valor: formatarReais(r.centavos),
  }));
}

/** Só filtra: a `posicao` continua a da fila do domínio (não renumera). */
export function filtrarPorOperadora(
  linhas: readonly LinhaFila[],
  operadoraId: string | null,
): LinhaFila[] {
  return operadoraId === null ? [...linhas] : linhas.filter((l) => l.operadoraId === operadoraId);
}

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * A busca de /glosas: guia, código, motivo ou operadora, como aparecem na tabela. Sem
 * diferença de acento nem de maiúscula ("ipe" acha "Ipê Saúde"). Busca vazia casa tudo.
 */
export function casaBusca(i: ItemFila, busca: string): boolean {
  const q = semAcento(busca.trim());
  if (!q) return true;
  return [i.guiaNumero, i.codigoGlosa, motivoDe(i.codigoGlosa), nomeOperadora(i.operadoraId)].some(
    (campo) => semAcento(campo).includes(q),
  );
}

/** Modelo da tela da fila. Não reordena: a ordem é a do domínio (score). */
export function modeloFila(fila: Fila): ModeloFila {
  return {
    ativa: fila.ativa.map(linha),
    expirados: fila.expirados.map(linha),
    resumo: resumo(fila.resumo),
  };
}
