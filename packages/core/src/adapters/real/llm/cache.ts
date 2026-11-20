import type { LlmPort } from "../../../ports";

/** Onde as redações ficam guardadas (memória nos testes, arquivo JSON na API). */
export interface ArmazemLlm {
  ler(chave: string): Promise<unknown | undefined>;
  gravar(chave: string, valor: unknown): Promise<void>;
}

export function criarArmazemMemoria(inicial: Record<string, unknown> = {}): ArmazemLlm & {
  conteudo: () => Record<string, unknown>;
} {
  const m = new Map(Object.entries(inicial));
  return {
    ler: async (k) => m.get(k),
    gravar: async (k, v) => {
      m.set(k, v);
    },
    conteudo: () => Object.fromEntries(m),
  };
}

/** JSON com chaves em ordem: a mesma entrada gera sempre o mesmo texto, e o mesmo hash. */
export function jsonCanonico(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jsonCanonico).join(",")}]`;
  if (v !== null && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonCanonico(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export async function sha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type ChaveCache = { versao: string; modelo: string };

export async function chaveDaRedacao(
  base: ChaveCache,
  entrada: Parameters<LlmPort["redigirRecurso"]>[0],
): Promise<string> {
  return sha256(jsonCanonico({ ...base, glosa: entrada.glosa, fatos: entrada.fatos }));
}

/**
 * Cache por hash da entrada (versão do prompt + modelo + glosa + fatos). Em `somenteLeitura`
 * (demo pública sem chave) nunca chama o LLM: sem cache, lança e a reserva assume.
 */
export function comCache(
  llm: LlmPort | null,
  armazem: ArmazemLlm,
  opcoes: ChaveCache & { aoAcertar?: (chave: string) => void },
): LlmPort {
  return {
    async redigirRecurso(entrada) {
      const chave = await chaveDaRedacao(opcoes, entrada);
      const guardado = await armazem.ler(chave);
      if (guardado !== undefined) {
        opcoes.aoAcertar?.(chave);
        return guardado;
      }
      if (!llm) throw new Error("sem redação em cache e sem LLM configurado");
      const novo = await llm.redigirRecurso(entrada);
      await armazem.gravar(chave, novo);
      return novo;
    },
  };
}

/** Se o principal falhar (rede, cota, saída recusada), a reserva redige. A demo não quebra. */
export function comReserva(
  principal: LlmPort,
  reserva: LlmPort,
  aoFalhar?: (erro: unknown) => void,
): LlmPort {
  return {
    async redigirRecurso(entrada) {
      try {
        return await principal.redigirRecurso(entrada);
      } catch (e) {
        aoFalhar?.(e);
        return reserva.redigirRecurso(entrada);
      }
    },
  };
}
