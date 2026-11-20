import type { TransporteLlm } from "./llm-gemini";

/** Modelo estável recomendado pela doc do Gemini para projeto novo (consultada em 20/11/2026). */
export const MODELO_GEMINI_PADRAO = "gemini-3.5-flash-lite";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export type OpcoesGemini = {
  apiKey: string;
  modelo?: string | undefined;
  timeoutMs?: number | undefined;
  /** MINIMAL | LOW | MEDIUM | HIGH. Omitido por padrão: dá erro em modelo sem thinking. */
  thinkingLevel?: string | undefined;
  maxOutputTokens?: number | undefined;
  fetch?: typeof fetch | undefined;
  aoUsar?: ((uso: UsoGemini) => void) | undefined;
};

export type UsoGemini = {
  modelo: string;
  entrada: number;
  emCache: number;
  saida: number;
  pensamento: number;
};

type RespostaGemini = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
  usageMetadata?: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
  error?: { code?: number; message?: string; status?: string };
};

/**
 * `generateContent` do Gemini por REST (sem SDK). Saída estruturada por `responseJsonSchema`.
 * Instruções vão em `systemInstruction` (prefixo fixo, aproveitado pelo cache implícito).
 */
export function criarTransporteGemini(o: OpcoesGemini): TransporteLlm {
  const modelo = o.modelo ?? MODELO_GEMINI_PADRAO;
  const http = o.fetch ?? fetch;
  const timeoutMs = o.timeoutMs ?? 20_000;
  return async (pedido) => {
    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      responseJsonSchema: pedido.schema,
      maxOutputTokens: o.maxOutputTokens ?? 2048,
    };
    if (o.thinkingLevel) generationConfig.thinkingConfig = { thinkingLevel: o.thinkingLevel };
    const corpo = {
      systemInstruction: { parts: [{ text: pedido.instrucoes }] },
      contents: [{ role: "user", parts: [{ text: pedido.mensagem }] }],
      generationConfig,
    };
    let resp: Response;
    const controle = new AbortController();
    let estourou = false;
    const relogio = setTimeout(() => {
      estourou = true;
      controle.abort();
    }, timeoutMs);
    try {
      resp = await http(`${BASE}/${encodeURIComponent(modelo)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": o.apiKey },
        body: JSON.stringify(corpo),
        signal: controle.signal,
      });
    } catch (e) {
      throw new Error(
        estourou
          ? `Gemini: sem resposta em ${timeoutMs} ms`
          : `Gemini: falha de rede (${String(e)})`,
      );
    } finally {
      clearTimeout(relogio);
    }
    const json = (await resp.json().catch(() => ({}))) as RespostaGemini;
    if (!resp.ok) {
      throw new Error(
        `Gemini: HTTP ${resp.status}${json.error?.status ? ` ${json.error.status}` : ""}: ${json.error?.message ?? "sem detalhe"}`,
      );
    }
    if (json.promptFeedback?.blockReason) {
      throw new Error(`Gemini: pedido bloqueado (${json.promptFeedback.blockReason})`);
    }
    const candidato = json.candidates?.[0];
    if (!candidato) throw new Error("Gemini: resposta sem candidatos");
    if (candidato.finishReason && candidato.finishReason !== "STOP") {
      throw new Error(`Gemini: resposta interrompida (${candidato.finishReason})`);
    }
    const texto = (candidato.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
    if (texto.trim() === "") throw new Error("Gemini: resposta sem texto");
    const u = json.usageMetadata ?? {};
    o.aoUsar?.({
      modelo,
      entrada: u.promptTokenCount ?? 0,
      emCache: u.cachedContentTokenCount ?? 0,
      saida: u.candidatesTokenCount ?? 0,
      pensamento: u.thoughtsTokenCount ?? 0,
    });
    return texto;
  };
}
