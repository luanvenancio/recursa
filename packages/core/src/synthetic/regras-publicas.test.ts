import { describe, expect, test } from "bun:test";
import type { FontePublica } from "../contracts";
import { LIMITE_JUSTIFICATIVA } from "../domain/justificativa/justificativa";
import { gerarDados } from "./gerador";
import { PERFIS_PUBLICOS } from "./regras-publicas";

const conferirFonte = (f: FontePublica) => {
  expect(f.url).toMatch(/^https:\/\/\S+$/);
  expect(f.documento.length).toBeGreaterThan(0);
  expect(f.emissor.length).toBeGreaterThan(0);
  expect(Number.isInteger(f.pagina) && f.pagina >= 1).toBe(true);
  // Trecho curto: serve para achar a regra na página, não para reproduzir o manual.
  expect(f.trecho.length).toBeGreaterThan(10);
  expect(f.trecho.length).toBeLessThanOrEqual(120);
};

describe("regras públicas de recurso", () => {
  test("toda regra e toda cláusula de prazo aponta documento, página e trecho", () => {
    expect(PERFIS_PUBLICOS.length).toBe(3);
    for (const perfil of PERFIS_PUBLICOS) {
      conferirFonte(perfil.fontePrazo);
      expect(perfil.regras.some((r) => r.tipo === "canal")).toBe(true);
      for (const regra of perfil.regras) {
        conferirFonte(regra.fonte);
        expect(regra.texto.endsWith(".")).toBe(true);
      }
    }
  });

  test("a cláusula de prazo diz o número de dias e cabe numa justificativa", () => {
    for (const perfil of PERFIS_PUBLICOS) {
      const texto = perfil.clausulaPrazo(45);
      expect(texto).toContain("45 dias");
      expect(texto.length).toBeLessThanOrEqual(110);
    }
  });

  test("quando o manual fixa o prazo, o trecho citado traz o mesmo número", () => {
    for (const perfil of PERFIS_PUBLICOS) {
      if (perfil.prazoRecursoDias === undefined) continue;
      expect(perfil.fontePrazo.trecho).toContain(String(perfil.prazoRecursoDias));
    }
  });

  test("o limite de 500 caracteres do domínio é o do manual", () => {
    const limites = PERFIS_PUBLICOS.flatMap((p) => p.regras)
      .filter((r) => r.tipo === "limite_justificativa" && r.valor !== undefined)
      .map((r) => r.valor);
    expect(limites).toEqual([LIMITE_JUSTIFICATIVA]);
  });
});

describe("contratos da demo com regras públicas", () => {
  test("cada contrato cita a fonte do prazo e declara as regras do recurso", () => {
    for (const seed of [1, 7, 42]) {
      const { contratos } = gerarDados(seed);
      expect(contratos.length).toBe(3);
      contratos.forEach((contrato, i) => {
        const perfil = PERFIS_PUBLICOS[i];
        if (!perfil) throw new Error("perfil ausente");
        const prazo = contrato.clausulas.find((c) => c.id.endsWith("-prazo"));
        expect(prazo?.fonte).toEqual(perfil.fontePrazo);
        expect(prazo?.texto).toBe(perfil.clausulaPrazo(contrato.prazoRecursoDias));
        expect(contrato.regrasRecurso).toEqual(perfil.regras);
        if (perfil.prazoRecursoDias !== undefined) {
          expect(contrato.prazoRecursoDias).toBe(perfil.prazoRecursoDias);
        } else {
          expect([30, 45, 60]).toContain(contrato.prazoRecursoDias);
        }
      });
    }
  });

  test("a demo tem prazos de recurso diferentes entre operadoras", () => {
    const prazos = new Set(gerarDados(42).contratos.map((c) => c.prazoRecursoDias));
    expect(prazos.size).toBeGreaterThan(1);
  });
});
