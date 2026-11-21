/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import type { Cliente, Recurso } from "./api";
import { criarCacheRecursos } from "./recursos-cache";

const rec = (itemId: string): Recurso => ({
  id: `rec-${itemId}`,
  itemId,
  status: "rascunho",
  carta: "c",
  xml: "<x/>",
  afirmacoes: [],
  justificativa: [],
});

function cliente(existentes: Recurso[] = []) {
  const chamadas: string[] = [];
  let falharGerar = false;
  const c: Pick<Cliente, "recursos" | "gerarRecurso"> = {
    recursos: async () => {
      chamadas.push("listar");
      return { ok: true, status: 200, dados: { recursos: [...existentes] } };
    },
    gerarRecurso: async (itemId) => {
      chamadas.push(`gerar:${itemId}`);
      if (falharGerar) return { ok: false, status: 502, erro: { tipo: "llm_indisponivel" } };
      const r = rec(itemId);
      existentes.push(r);
      return { ok: true, status: 201, dados: r };
    },
  };
  return {
    c,
    chamadas,
    falhar: (v: boolean) => {
      falharGerar = v;
    },
  };
}

describe("cache de recursos", () => {
  test("aquecer só lê: não gera recurso e deixa pronto o que já existe", async () => {
    const { c, chamadas } = cliente([rec("a")]);
    const cache = criarCacheRecursos(c);
    await cache.aquecer();
    expect(chamadas).toEqual(["listar"]);
    expect(cache.pronto("a")?.id).toBe("rec-a");
    expect(cache.pronto("b")).toBeUndefined();
  });

  test("aquecer seguidas vezes dentro da janela lê uma vez só", async () => {
    let t = 0;
    const { c, chamadas } = cliente();
    const cache = criarCacheRecursos(c, () => t);
    await cache.aquecer();
    t = 1_000;
    await cache.aquecer();
    t = 6_000;
    await cache.aquecer();
    expect(chamadas).toEqual(["listar", "listar"]);
  });

  test("abrir gera uma vez, mesmo com chamadas simultâneas, e depois responde do cache", async () => {
    const { c, chamadas } = cliente();
    const cache = criarCacheRecursos(c);
    const [x, y] = await Promise.all([cache.abrir("a"), cache.abrir("a")]);
    expect(x.ok && y.ok).toBe(true);
    await cache.abrir("a");
    expect(chamadas).toEqual(["listar", "gerar:a"]);
    expect(cache.pronto("a")?.id).toBe("rec-a");
  });

  test("falha não fica guardada", async () => {
    const { c, chamadas, falhar } = cliente();
    const cache = criarCacheRecursos(c);
    falhar(true);
    expect((await cache.abrir("a")).ok).toBe(false);
    falhar(false);
    expect((await cache.abrir("a")).ok).toBe(true);
    expect(chamadas.filter((x) => x.startsWith("gerar"))).toHaveLength(2);
  });

  test("esquecer e limpar fazem a próxima abertura reler", async () => {
    const { c, chamadas } = cliente([rec("a")]);
    const cache = criarCacheRecursos(c);
    await cache.abrir("a");
    cache.esquecer("a");
    expect(cache.pronto("a")).toBeUndefined();
    await cache.abrir("a");
    cache.limpar();
    await cache.abrir("a");
    expect(chamadas).toEqual(["listar", "listar", "listar"]);
  });
});
