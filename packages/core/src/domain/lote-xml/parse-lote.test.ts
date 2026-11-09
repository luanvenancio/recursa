import { describe, expect, test } from "bun:test";
import { injetarErros } from "../../synthetic/erros";
import { gerarDados } from "../../synthetic/gerador";
import { serializarLoteXml } from "../../synthetic/xml-tiss";
import { paraLote, parseLoteXml } from "./parse-lote";

const idxml = (id: string) => id.replace(/^op-/, "").slice(0, 12);

function viaXml(xml: string, clinicaId: string, operadoraId: string) {
  const r = parseLoteXml(xml);
  if (r._tag !== "ok") throw new Error(`parse falhou: ${JSON.stringify(r.erro)}`);
  return paraLote(r.valor, { clinicaId, operadoraId });
}

describe("parseLoteXml", () => {
  test("A1: lotes do gerador voltam equivalentes ao original", () => {
    for (const seed of [1, 42, 2026]) {
      const dados = gerarDados(seed);
      for (const lote of dados.lotes) {
        const volta = viaXml(serializarLoteXml(dados, lote), lote.clinicaId, lote.operadoraId);
        expect(volta).toEqual({ ...lote, id: idxml(lote.id) });
      }
    }
  });

  test("A2: lotes mutados (campo ausente, envio atrasado) também voltam equivalentes", () => {
    const dados = gerarDados(42);
    const mutados = injetarErros(dados, 42).filter(
      (x) => x.rotulo.esperado === "violacao_contrato",
    );
    expect(mutados.length).toBeGreaterThan(0);
    for (const x of mutados) {
      const volta = viaXml(x.xml, x.lote.clinicaId, x.lote.operadoraId);
      expect(volta).toEqual({ ...x.lote, id: idxml(x.lote.id) });
    }
    const semCampo = mutados.find((x) => x.rotulo.mutacao === "campo_obrigatorio_ausente");
    const alvo = semCampo?.rotulo.violacoes[0]?.guiaNumero;
    const guia = semCampo && viaXml(semCampo.xml, "c", "o").guias.find((g) => g.numero === alvo);
    expect(guia?.campos?.indicacaoClinica).toBeUndefined();
  });

  test("A3: entradas ruins viram erro com o tipo certo", () => {
    const dados = gerarDados(1);
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    const xml = serializarLoteXml(dados, lote);
    const tipo = (s: string) => {
      const r = parseLoteXml(s);
      return r._tag === "erro" ? r.erro.tipo : "ok";
    };
    expect(tipo("<ans:mensagemTISS><ans:cabecalho>")).toBe("xml_malformado");
    expect(tipo("nao e xml")).toBe("xml_malformado");
    expect(tipo("<outra><coisa/></outra>")).toBe("estrutura_invalida");
    expect(tipo(xml.replace(/<ans:guiaSP-SADT>.*<\/ans:guiaSP-SADT>/s, ""))).toBe(
      "estrutura_invalida",
    );
    expect(tipo(xml.replace(/<ans:valorUnitario>[^<]*</, "<ans:valorUnitario>abc<"))).toBe(
      "valor_invalido",
    );
  });

  test("entrada hostil ou ambígua não lança e vira erro", () => {
    const dados = gerarDados(1);
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    const xml = serializarLoteXml(dados, lote);
    const tipo = (s: string) => {
      const r = parseLoteXml(s);
      return r._tag === "erro" ? r.erro.tipo : "ok";
    };
    expect(
      tipo(xml.replace("<ans:cabecalho>", "<ans:__proto__>x</ans:__proto__><ans:cabecalho>")),
    ).toBe("xml_malformado");
    expect(tipo(`${"<a>".repeat(20000)}${"</a>".repeat(20000)}`)).not.toBe("ok");
    const entidade = `<!DOCTYPE m [<!ENTITY x SYSTEM "file:///etc/passwd">]>${xml.replace(/^<\?xml[^>]*\?>/, "")}`;
    expect(tipo(entidade)).toBe("xml_malformado");
    // sequencialItem repetido na mesma guia
    const duplicado = xml.replace(
      /<ans:sequencialItem>\d+<\/ans:sequencialItem>/g,
      "<ans:sequencialItem>1</ans:sequencialItem>",
    );
    if (lote.guias.some((g) => g.itens.length > 1)) {
      expect(tipo(duplicado)).toBe("estrutura_invalida");
    }
  });

  test("dinheiro: centavos exatos e formatos ruins", () => {
    const dados = gerarDados(1);
    const lote = dados.lotes[0];
    if (!lote) throw new Error("sem lote");
    const xml = serializarLoteXml(dados, lote);
    const valor = (v: string) => {
      const r = parseLoteXml(xml.replace(/<ans:valorUnitario>[^<]*</, `<ans:valorUnitario>${v}<`));
      return r._tag === "ok" ? r.valor.guias[0]?.itens[0]?.valorFaturado : r.erro.tipo;
    };
    expect(valor("0.50")).toBe(50);
    expect(valor("1234.56")).toBe(123456);
    for (const ruim of ["-1.00", "1e3", ".5", "1.", "1,50", "0.505"]) {
      expect(valor(ruim)).toBe("valor_invalido");
    }
  });
});
