import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  type ArmazemLlm,
  type LlmPort,
  MODELO_GEMINI_PADRAO,
  VERSAO_PROMPT,
  comCache,
  comReserva,
  criarLlmFake,
  criarLlmReal,
  criarTransporteGemini,
} from "@recursa/core";

/** Redações do Gemini geradas por `bun run llm:pregerar`, commitadas: a demo pública só lê. */
export const CAMINHO_CACHE_LLM = fileURLToPath(new URL("../llm-cache.json", import.meta.url));

/**
 * template: só o fake. cache: lê o cache commitado, o que faltar cai no template (demo pública,
 * sem chave). gemini: chama o Gemini quando não há cache e grava; falha cai no template.
 */
export type ModoLlm = "template" | "cache" | "gemini";

type Env = Record<string, string | undefined>;

/** Armazém em arquivo JSON com chaves ordenadas (diff legível). Gravar é melhor esforço. */
export function criarArmazemArquivo(caminho: string): ArmazemLlm & { tamanho: () => number } {
  const dados: Record<string, unknown> = existsSync(caminho)
    ? (JSON.parse(readFileSync(caminho, "utf8")) as Record<string, unknown>)
    : {};
  return {
    ler: async (k) => dados[k],
    gravar: async (k, v) => {
      dados[k] = v;
      const ordenado = Object.fromEntries(
        Object.entries(dados).sort(([a], [b]) => a.localeCompare(b)),
      );
      try {
        writeFileSync(caminho, `${JSON.stringify(ordenado, null, 2)}\n`);
      } catch (e) {
        console.warn(`[llm] não gravou o cache em ${caminho}: ${String(e)}`);
      }
    },
    tamanho: () => Object.keys(dados).length,
  };
}

export type LlmConfigurado = { llm: LlmPort; modo: ModoLlm; modelo: string };

export function criarLlm(
  env: Env = process.env,
  opcoes: { armazem?: ArmazemLlm; fetch?: typeof fetch; log?: (m: string) => void } = {},
): LlmConfigurado {
  const log = opcoes.log ?? ((m: string) => console.warn(m));
  const modelo = env.GEMINI_MODELO?.trim() || MODELO_GEMINI_PADRAO;
  const fake = criarLlmFake();
  if (env.LLM_PROVEDOR === "template") return { llm: fake, modo: "template", modelo };

  const armazem = opcoes.armazem ?? criarArmazemArquivo(CAMINHO_CACHE_LLM);
  const chave = env.GEMINI_API_KEY?.trim();
  const real = chave
    ? criarLlmReal({
        transporte: criarTransporteGemini({
          apiKey: chave,
          modelo,
          timeoutMs: Number(env.GEMINI_TIMEOUT_MS ?? 20_000),
          thinkingLevel: env.GEMINI_THINKING?.trim() || undefined,
          fetch: opcoes.fetch,
        }),
        aoRedigir: (r) =>
          r.recusas.length > 0 &&
          log(`[llm] corrigido após ${r.tentativas} tentativas: ${r.recusas.join(" | ")}`),
      })
    : null;
  const llm = comReserva(comCache(real, armazem, { versao: VERSAO_PROMPT, modelo }), fake, (e) =>
    log(`[llm] usando o template: ${e instanceof Error ? e.message : String(e)}`),
  );
  return { llm, modo: real ? "gemini" : "cache", modelo };
}
