import type { Fila, ItemFila } from "./api";

export type NivelUrgencia = "alta" | "media" | "baixa" | "expirado";
export type LinhaFila = {
  posicao: number;
  itemId: string;
  operadora: string;
  guia: string;
  codigoGlosa: string;
  valor: string;
  chance: string;
  score: string;
  diasRestantes: number;
  urgencia: { nivel: NivelUrgencia; rotulo: string };
};
export type ModeloFila = { ativa: LinhaFila[]; expirados: LinhaFila[] };

/** Centavos → "R$ 1.234,56" (sem depender de Intl/ICU). */
export function formatarReais(centavos: number): string {
  const sinal = centavos < 0 ? "-" : "";
  const abs = Math.abs(Math.round(centavos));
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sinal}R$ ${reais},${String(abs % 100).padStart(2, "0")}`;
}

/** "op-alfa" → "Operadora Alfa" (a API só expõe o id da operadora). */
export function rotuloOperadora(id: string): string {
  const nome = id.replace(/^op-/, "");
  return `Operadora ${nome.charAt(0).toUpperCase()}${nome.slice(1)}`;
}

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
  operadora: rotuloOperadora(i.operadoraId),
  guia: i.guiaNumero,
  codigoGlosa: i.codigoGlosa,
  valor: formatarReais(i.valorGlosado),
  chance: `${Math.round(i.chance * 100)}%`,
  score: i.score.toLocaleString("pt-BR", { maximumFractionDigits: 0 }),
  diasRestantes: i.diasRestantes,
  urgencia: urgencia(i.diasRestantes),
});

/** Modelo da tela da fila. Não reordena: a ordem é a do domínio (score). */
export function modeloFila(fila: Fila): ModeloFila {
  return { ativa: fila.ativa.map(linha), expirados: fila.expirados.map(linha) };
}
