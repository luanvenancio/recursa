import type { Clock } from "../../ports";

export type ClockFake = Clock & {
  avancarDias(dias: number): void;
  definir(iso: string): void;
};

const MS_DIA = 86_400_000;

/** Clock controlável para testes e demo: nunca lê o relógio do sistema. */
export function criarClockFake(inicial = "2026-11-08T12:00:00.000Z"): ClockFake {
  let ms = Date.parse(inicial);
  if (Number.isNaN(ms)) throw new Error(`instante inicial inválido: ${inicial}`);
  const iso = () => new Date(ms).toISOString();
  return {
    agora: iso,
    hoje: () => iso().slice(0, 10),
    avancarDias(dias) {
      if (!Number.isFinite(dias)) throw new Error(`dias inválido: ${dias}`);
      ms += dias * MS_DIA;
    },
    definir(novo) {
      const t = Date.parse(novo);
      if (Number.isNaN(t)) throw new Error(`instante inválido: ${novo}`);
      ms = t;
    },
  };
}
