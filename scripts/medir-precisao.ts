import { writeFileSync } from "node:fs";
import { conciliar } from "../packages/core/src/domain/conciliacao/conciliar";
import { validarContrato } from "../packages/core/src/domain/validacao-contrato/validar";
import { injetarErros } from "../packages/core/src/synthetic/erros";
import { gerarDados } from "../packages/core/src/synthetic/gerador";
import { validateTissXml } from "./spike-xsd";

type Contagem = { tp: number; fp: number; fn: number };
export type Metrica = {
  precisao: number | null;
  recall: number | null;
  tp: number;
  fp: number;
  fn: number;
};
export type Relatorio = {
  seeds: number;
  xsd: Metrica;
  contratoLote: Metrica;
  contratoViolacao: Metrica;
  conciliacao: Record<string, Metrica>;
};
export type ValidadorXsd = (xml: string) => Promise<{ valid: boolean }>;

const novo = (): Contagem => ({ tp: 0, fp: 0, fn: 0 });
const razao = (a: number, b: number) => (b === 0 ? null : a / b);
const metrica = (c: Contagem): Metrica => ({
  ...c,
  precisao: razao(c.tp, c.tp + c.fp),
  recall: razao(c.tp, c.tp + c.fn),
});
const marcar = (c: Contagem, previsto: boolean, real: boolean) => {
  if (previsto && real) c.tp++;
  else if (previsto) c.fp++;
  else if (real) c.fn++;
};

const CATEGORIAS = ["pago_integral", "pago_parcial", "glosado_integral", "nao_encontrado"];
const chave = (v: { regra: string; guiaNumero?: string | undefined; campo?: string | undefined }) =>
  `${v.regra}|${v.guiaNumero ?? ""}|${v.campo ?? ""}`;

/** Roda o gerador com cada seed e compara validadores e conciliador com o gabarito. */
export async function medir(
  seeds: number[],
  xsd: ValidadorXsd = validateTissXml,
): Promise<Relatorio> {
  const cXsd = novo();
  const cLote = novo();
  const cViol = novo();
  const cConc = Object.fromEntries(CATEGORIAS.map((c) => [c, novo()])) as Record<string, Contagem>;

  for (const seed of seeds) {
    const dados = gerarDados(seed);
    for (const x of injetarErros(dados, seed)) {
      const contrato = dados.contratos.find((c) => c.operadoraId === x.lote.operadoraId);
      if (!contrato) throw new Error(`sem contrato para ${x.lote.operadoraId}`);

      marcar(cXsd, !(await xsd(x.xml)).valid, x.rotulo.esperado === "erro_schema");

      const r = validarContrato(x.lote, contrato);
      if (r._tag !== "ok") throw new Error("validarContrato retornou erro");
      marcar(cLote, r.valor.length > 0, x.rotulo.esperado === "violacao_contrato");
      const previstas = new Set(r.valor.map(chave));
      const reais = new Set(x.rotulo.violacoes.map(chave));
      for (const k of previstas) marcar(cViol, true, reais.has(k));
      for (const k of reais) if (!previstas.has(k)) marcar(cViol, false, true);
    }

    for (const lote of dados.lotes) {
      const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
      const r = conciliar(lote, dem?.itens ?? []);
      if (r._tag !== "ok") throw new Error("conciliar retornou erro");
      const previsto = new Map(r.valor.map((i) => [i.itemId, i.categoria]));
      const gabaritados = new Set(
        dados.gabarito.conciliacao.filter((x) => x.loteId === lote.id).map((g) => g.itemId),
      );
      for (const [itemId, cat] of previsto) {
        if (!gabaritados.has(itemId)) marcar(cConc[cat] as Contagem, true, false);
      }
      for (const g of dados.gabarito.conciliacao.filter((x) => x.loteId === lote.id)) {
        for (const cat of CATEGORIAS) {
          marcar(cConc[cat] as Contagem, previsto.get(g.itemId) === cat, g.categoria === cat);
        }
      }
    }
  }
  return {
    seeds: seeds.length,
    xsd: metrica(cXsd),
    contratoLote: metrica(cLote),
    contratoViolacao: metrica(cViol),
    conciliacao: Object.fromEntries(Object.entries(cConc).map(([k, v]) => [k, metrica(v)])),
  };
}

const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);

export function formatar(r: Relatorio): string {
  const linha = (nome: string, m: Metrica) =>
    `| ${nome} | ${pct(m.precisao)} | ${pct(m.recall)} | ${m.tp} | ${m.fp} | ${m.fn} |`;
  return [
    `# Precisão e recall (${r.seeds} seeds)`,
    "",
    "| Medição | Precisão | Recall | TP | FP | FN |",
    "|---|---|---|---|---|---|",
    linha("XSD", r.xsd),
    linha("Contrato (lote)", r.contratoLote),
    linha("Contrato (violação)", r.contratoViolacao),
    ...Object.entries(r.conciliacao).map(([k, m]) => linha(`Conciliação: ${k}`, m)),
    "",
  ].join("\n");
}

/** Perfeito = nenhum falso positivo/negativo (métricas n/a não contam como falha). */
export const perfeito = (r: Relatorio): boolean =>
  r.seeds > 0 &&
  [r.xsd, r.contratoLote, r.contratoViolacao, ...Object.values(r.conciliacao)].every(
    (m) => m.fp === 0 && m.fn === 0,
  );

if (import.meta.main) {
  const args = process.argv.slice(2);
  const iOut = args.indexOf("--out");
  const out = iOut >= 0 ? args[iOut + 1] : undefined;
  if (iOut >= 0 && !out) {
    console.error("uso: medir-precisao [N] [--out arquivo.md] (--out exige um caminho)");
    process.exit(2);
  }
  const posicionais = args.filter((a, i) => a !== "--out" && (iOut < 0 || i !== iOut + 1));
  const n = Number(posicionais[0] ?? 5);
  if (!Number.isInteger(n) || n <= 0) {
    console.error(`N inválido: ${posicionais[0]} (use um inteiro positivo)`);
    process.exit(2);
  }
  const relatorio = await medir(Array.from({ length: n }, (_, i) => i));
  const texto = formatar(relatorio);
  console.log(texto);
  if (out) writeFileSync(out, texto, "utf8");
  if (!perfeito(relatorio)) process.exitCode = 1;
}
