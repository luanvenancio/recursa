import { describe, expect, test } from "bun:test";
import { diasRestantes } from "./prazo";

describe("diasRestantes", () => {
  test("A1: prazo menos dias decorridos", () => {
    const ok = (base: string, hoje: string) => {
      const r = diasRestantes(base, hoje, 60);
      return r._tag === "ok" ? r.valor : "erro";
    };
    expect(ok("2026-10-05", "2026-10-05")).toBe(60);
    expect(ok("2026-10-05", "2026-10-15")).toBe(50);
    expect(ok("2026-10-05", "2026-12-04")).toBe(0);
    expect(ok("2026-10-05", "2026-12-05")).toBe(-1);
    expect(ok("2026-10-05", "2026-10-01")).toBe(64);
  });

  test("A1: data inválida é erro", () => {
    expect(diasRestantes("2026-02-30", "2026-03-01", 60)._tag).toBe("erro");
    expect(diasRestantes("2026-10-05", "ontem", 60)._tag).toBe("erro");
  });
});
