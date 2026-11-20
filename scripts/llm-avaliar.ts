/**
 * Gera o recurso de cada glosa ativa da demo pelo LLM configurado e mede a qualidade.
 * Com GEMINI_API_KEY, o que não está em cache chama o Gemini e grava em apps/api/llm-cache.json
 * (é a pré-geração). Sem chave, mede o que o cache e o template produzem.
 *
 *   bun run llm:avaliar              # 10 glosas, relatório no terminal
 *   bun run llm:avaliar --limite 5
 *   bun run llm:pregerar             # todas as glosas e grava docs/llm-avaliacao.md
 */
import { writeFileSync } from "node:fs";
import { criarLlm } from "../apps/api/src/llm";
import { criarDepsDemo } from "../apps/api/src/wiring";
import { gerarRecurso, montarFilaRecurso, recursoLlmSaidaSchema } from "../packages/core/src";
import {
  LIMITE_JUSTIFICATIVA as LIMITE_JUSTIFICATIVA_RECURSO,
  validarJustificativa as validarJustificativaRecurso,
} from "../packages/core/src/domain/justificativa/justificativa";

const args = process.argv.slice(2);
const valor = (nome: string) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const todas = args.includes("--todas");
const limite = todas ? Number.POSITIVE_INFINITY : Number(valor("--limite") ?? 10);
const saidaMd = valor("--relatorio");

let reservas = 0;
let correcoes = 0;
const motivosReserva: string[] = [];
const { llm, modo, modelo } = criarLlm(process.env, {
  log: (m) => {
    if (m.includes("usando o template")) {
      reservas++;
      motivosReserva.push(m.replace("[llm] usando o template: ", ""));
    } else if (m.includes("corrigido")) correcoes++;
  },
});

const deps = await criarDepsDemo(42, { llm });
const fila = await montarFilaRecurso({ repos: deps.repos, clock: deps.clock });
if (fila._tag !== "ok") throw new Error(`fila: ${JSON.stringify(fila.erro)}`);
const alvos = fila.valor.ativa.slice(0, limite);

type Linha = {
  itemId: string;
  operadoraId: string;
  ok: boolean;
  tamanho: number;
  fontes: number;
  numerosSemFonte: number;
  erro?: string;
  texto?: string;
};
const linhas: Linha[] = [];
const inicio = performance.now();
for (const alvo of alvos) {
  const r = await gerarRecurso({ repos: deps.repos, llm: deps.llm }, { itemId: alvo.itemId });
  if (r._tag !== "ok") {
    linhas.push({
      itemId: alvo.itemId,
      operadoraId: alvo.operadoraId,
      ok: false,
      tamanho: 0,
      fontes: 0,
      numerosSemFonte: 0,
      erro: JSON.stringify(r.erro),
    });
    continue;
  }
  const s = recursoLlmSaidaSchema.parse(r.valor);
  const v = validarJustificativaRecurso(s.justificativa, r.valor.fatos);
  linhas.push({
    itemId: alvo.itemId,
    operadoraId: alvo.operadoraId,
    ok: v._tag === "ok",
    tamanho: s.carta.length,
    fontes: v._tag === "ok" ? v.valor.fontes.length : 0,
    numerosSemFonte: v._tag === "ok" ? v.valor.numerosSemFonte.length : 0,
    ...(v._tag === "erro" ? { erro: JSON.stringify(v.erro) } : {}),
    texto: s.carta,
  });
}
const segundos = (performance.now() - inicio) / 1000;

const n = linhas.length;
const pct = (x: number) => (n === 0 ? "-" : `${((100 * x) / n).toFixed(0)}%`);
const validas = linhas.filter((l) => l.ok).length;
const dentro = linhas.filter((l) => l.tamanho <= LIMITE_JUSTIFICATIVA_RECURSO).length;
const semNumeroSolto = linhas.filter((l) => l.ok && l.numerosSemFonte === 0).length;
const mediaFontes = n === 0 ? 0 : linhas.reduce((a, l) => a + l.fontes, 0) / n;

const resumo = [
  "# Avaliação do redator de recurso",
  "",
  `Modo: **${modo}**${modo === "template" ? "" : ` (modelo ${modelo})`}. Glosas: ${n}. Tempo: ${segundos.toFixed(1)} s.`,
  "",
  "| Métrica | Valor |",
  "|---|---|",
  `| Passa na validação do domínio (fontes existem, texto sai do fato, 1 parágrafo, ≤ ${LIMITE_JUSTIFICATIVA_RECURSO}) | ${validas}/${n} (${pct(validas)}) |`,
  `| Dentro do limite de caracteres | ${dentro}/${n} (${pct(dentro)}) |`,
  `| Sem número fora de referência | ${semNumeroSolto}/${n} (${pct(semNumeroSolto)}) |`,
  `| Fontes citadas por recurso (média) | ${mediaFontes.toFixed(1)} |`,
  `| Redigidas pelo LLM ou cache | ${n - reservas}/${n} (${pct(n - reservas)}) |`,
  `| Precisaram de correção (2ª tentativa) | ${correcoes} |`,
  `| Caíram no template (reserva) | ${reservas} |`,
  "",
  ...(motivosReserva.length > 0
    ? ["## Motivos da reserva", "", ...[...new Set(motivosReserva)].map((m) => `- ${m}`), ""]
    : []),
  "## Exemplos",
  "",
  ...linhas.slice(0, 3).map((l) => `- **${l.itemId}** (${l.operadoraId}): ${l.texto ?? l.erro}`),
  "",
].join("\n");

console.log(resumo);
if (saidaMd) {
  writeFileSync(saidaMd, resumo);
  console.log(`relatório gravado em ${saidaMd}`);
}
if (validas < n) process.exitCode = 1;
