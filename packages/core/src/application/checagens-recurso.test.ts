import { describe, expect, test } from "bun:test";
import { criarClockFake } from "../adapters/fake/clock-fake";
import { criarLlmFake } from "../adapters/fake/llm/llm-fake";
import { criarPaymentFake } from "../adapters/fake/payment-fake";
import { criarRepositoriosFake } from "../adapters/fake/repositorios-fake";
import type { OperadoraPort } from "../ports";
import { gerarDados } from "../synthetic/gerador";
import { aprovarRecurso, checarRecurso, conciliarLote, enviarRecurso, gerarRecurso } from "./index";

const dados = gerarDados(42);
const primeiroEnvio = dados.lotes.map((l) => l.dataEnvio).sort()[0] as string;

/** Um recurso aprovado por operadora, com o relógio no dia do primeiro envio (tudo no prazo). */
async function ambiente() {
  const repos = criarRepositoriosFake({ contratos: dados.contratos });
  const clock = criarClockFake(`${primeiroEnvio}T12:00:00.000Z`);
  const porOperadora = new Map<string, string>();
  for (const lote of dados.lotes) {
    await repos.lotes.salvar(lote);
    const dem = dados.demonstrativos.find((d) => d.loteId === lote.id);
    const c = await conciliarLote({ repos }, { loteId: lote.id, demonstrativo: dem?.itens ?? [] });
    if (c._tag !== "ok") throw new Error("conciliar falhou");
    const primeira = c.valor.glosas[0];
    if (primeira && !porOperadora.has(lote.operadoraId)) {
      porOperadora.set(lote.operadoraId, primeira.itemId);
    }
  }
  const aprovado = async (operadoraId: string) => {
    const itemId = porOperadora.get(operadoraId);
    if (!itemId) throw new Error(`sem glosa para ${operadoraId}`);
    const r = await gerarRecurso({ repos, llm: criarLlmFake() }, { itemId });
    if (r._tag !== "ok") throw new Error(`gerar falhou: ${JSON.stringify(r.erro)}`);
    const a = await aprovarRecurso({ repos }, { recursoId: r.valor.id });
    if (a._tag !== "ok") throw new Error("aprovar falhou");
    return a.valor;
  };
  return { repos, clock, aprovado };
}

const operadoraQueContaChamadas = () => {
  let chamadas = 0;
  const operadora: OperadoraPort = {
    decidirRecurso: async () => {
      chamadas++;
      return { resultado: "pago", valorPago: 100 };
    },
  };
  return { operadora, chamadas: () => chamadas };
};

describe("checarRecurso", () => {
  test("recurso gerado pelo sistema passa em todas as checagens", async () => {
    const { repos, clock, aprovado } = await ambiente();
    for (const operadoraId of ["op-alfa", "op-beta", "op-gama"]) {
      const rec = await aprovado(operadoraId);
      const r = await checarRecurso({ repos, clock }, { recursoId: rec.id });
      if (r._tag !== "ok") throw new Error(JSON.stringify(r.erro));
      expect(r.valor.todasOk).toBe(true);
      expect(r.valor.checagens.every((c) => c.ok)).toBe(true);
    }
  });

  test("as checagens seguem as regras do contrato de cada operadora", async () => {
    const { repos, clock, aprovado } = await ambiente();
    const ids = async (operadoraId: string) => {
      const rec = await aprovado(operadoraId);
      const r = await checarRecurso({ repos, clock }, { recursoId: rec.id });
      if (r._tag !== "ok") throw new Error(JSON.stringify(r.erro));
      return r.valor.checagens;
    };
    // Alfa (perfil XML TISS) declara 500 caracteres e no máximo dois recursos por item.
    const alfa = await ids("op-alfa");
    expect(alfa.map((c) => c.id)).toEqual([
      "prazo",
      "valor",
      "justificativa",
      "chaves",
      "limite_recursos",
    ]);
    expect(alfa.find((c) => c.id === "justificativa")?.fonte?.pagina).toBe(16);
    expect(alfa.find((c) => c.id === "limite_recursos")?.dados).toEqual({
      recursosAnteriores: 0,
      maximo: 2,
    });
    // Beta (portal, 60 dias) não declara limite de recursos: a checagem não aparece.
    const beta = await ids("op-beta");
    expect(beta.map((c) => c.id)).toEqual(["prazo", "valor", "justificativa", "chaves"]);
    expect(beta.find((c) => c.id === "justificativa")?.fonte).toBeUndefined();
  });

  test("recurso inexistente devolve recurso_nao_encontrado", async () => {
    const { repos, clock } = await ambiente();
    const r = await checarRecurso({ repos, clock }, { recursoId: "nao-existe" });
    expect(r._tag === "erro" && r.erro.tipo).toBe("recurso_nao_encontrado");
  });
});

describe("enviarRecurso com checagem reprovada", () => {
  test("prazo vencido: não chama a operadora, não grava e mantém aprovado", async () => {
    const { repos, clock, aprovado } = await ambiente();
    const rec = await aprovado("op-gama");
    clock.avancarDias(400);
    const { operadora, chamadas } = operadoraQueContaChamadas();

    const r = await enviarRecurso(
      { repos, clock, operadora, payment: criarPaymentFake() },
      { recursoId: rec.id },
    );

    if (r._tag !== "erro" || r.erro.tipo !== "checagem_reprovada") {
      throw new Error(`esperava checagem_reprovada: ${JSON.stringify(r)}`);
    }
    expect(r.erro.falhas.map((f) => f.id)).toEqual(["prazo"]);
    expect(chamadas()).toBe(0);
    expect(await repos.pagamentos.listar()).toEqual([]);
    expect((await repos.recursos.buscar(rec.id))?.status).toBe("aprovado");
  });

  test("valor recursado maior que o glosado no demonstrativo não sai", async () => {
    const { repos, clock, aprovado } = await ambiente();
    const rec = await aprovado("op-alfa");
    const adulterado = {
      ...rec,
      fatos: (rec.fatos ?? []).map((f) =>
        f.id.startsWith("fato:glosa:") && f.dados
          ? { ...f, dados: { ...f.dados, valorGlosado: Number(f.dados.valorGlosado) + 1 } }
          : f,
      ),
    };
    await repos.recursos.salvar(adulterado);
    const { operadora, chamadas } = operadoraQueContaChamadas();

    const r = await enviarRecurso(
      { repos, clock, operadora, payment: criarPaymentFake() },
      { recursoId: rec.id },
    );

    if (r._tag !== "erro" || r.erro.tipo !== "checagem_reprovada") {
      throw new Error(`esperava checagem_reprovada: ${JSON.stringify(r)}`);
    }
    expect(r.erro.falhas.map((f) => f.id)).toEqual(["valor"]);
    expect(r.erro.falhas[0]?.fonte?.emissor).toBe("Plan-Assiste MPU");
    expect(chamadas()).toBe(0);
  });

  test("recurso de outra guia que não a do demonstrativo não sai", async () => {
    const { repos, clock, aprovado } = await ambiente();
    const rec = await aprovado("op-beta");
    await repos.recursos.salvar({
      ...rec,
      fatos: (rec.fatos ?? []).map((f) =>
        f.id.startsWith("fato:guia:") && f.dados
          ? { ...f, dados: { ...f.dados, guiaNumero: "GUIA-TROCADA" } }
          : f,
      ),
    });
    const { operadora, chamadas } = operadoraQueContaChamadas();

    const r = await enviarRecurso(
      { repos, clock, operadora, payment: criarPaymentFake() },
      { recursoId: rec.id },
    );

    if (r._tag !== "erro" || r.erro.tipo !== "checagem_reprovada") {
      throw new Error(`esperava checagem_reprovada: ${JSON.stringify(r)}`);
    }
    expect(r.erro.falhas.map((f) => f.id)).toEqual(["chaves"]);
    expect(chamadas()).toBe(0);
  });
});
