import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateTissXml } from "./spike-xsd";

const fixture = (name: string) =>
  readFileSync(join(import.meta.dir, "..", "fixtures", "tiss", name), "utf8");

describe("spike XSD TISS 4.03.00 dentro do Bun", () => {
  test("A1: XML sintético válido passa no XSD oficial", async () => {
    const result = await validateTissXml(fixture("valid-minimal.xml"));
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  test("A2: XML com erro de schema falha com mensagem e localização", async () => {
    const result = await validateTissXml(fixture("invalid-schema.xml"));
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    const first = result.errors[0];
    expect(first?.message).toContain("Padrao");
    expect(first?.loc?.lineNumber).toBe(16);
  });
});
