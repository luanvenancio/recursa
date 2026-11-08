import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateXML } from "xmllint-wasm";
import type { XMLValidationResult } from "xmllint-wasm";

const XSD_DIR = join(import.meta.dir, "..", "fixtures", "xsd", "tiss-4.03.00");
const ROOT_XSD = "tissV4_03_00.xsd";
const XSD_FILES = [
  ROOT_XSD,
  "tissSimpleTypesV4_03_00.xsd",
  "tissComplexTypesV4_03_00.xsd",
  "tissGuiasV4_03_00.xsd",
  "tissAssinaturaDigital_v1.01.xsd",
  "xmldsig-core-schema.xsd",
];

// Os XSDs da ANS são ISO-8859-1: passamos os bytes crus para o libxml2
// respeitar a declaração de encoding de cada arquivo.
const loadXsd = (fileName: string) => ({
  fileName,
  contents: new Uint8Array(readFileSync(join(XSD_DIR, fileName))),
});

export function validateTissXml(xml: string): Promise<XMLValidationResult> {
  const [schema, ...preload] = XSD_FILES.map(loadXsd);
  if (!schema) throw new Error("XSD raiz não configurado");
  return validateXML({
    xml: { fileName: "lote.xml", contents: xml },
    schema,
    preload,
  });
}

async function main(): Promise<void> {
  const fixtures = join(import.meta.dir, "..", "fixtures", "tiss");
  const cases = [
    { name: "valid-minimal.xml", expectValid: true },
    { name: "invalid-schema.xml", expectValid: false },
  ];
  for (const { name, expectValid } of cases) {
    const result = await validateTissXml(
      readFileSync(join(fixtures, name), "utf8"),
    );
    const ok = result.valid === expectValid;
    console.log(`${ok ? "PASS" : "FAIL"} ${name} (valid=${result.valid})`);
    for (const e of result.errors) {
      console.log(`  linha ${e.loc?.lineNumber ?? "?"}: ${e.message}`);
    }
    if (!ok) process.exitCode = 1;
  }
}

if (import.meta.main) await main();
