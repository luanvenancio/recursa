import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ValidadorXmlPort } from "@recursa/core";
import { validateXML } from "xmllint-wasm";

const DIR = join(import.meta.dir, "..", "..", "..", "fixtures", "xsd", "tiss-4.03.00");
const RAIZ = "tissV4_03_00.xsd";
const ARQUIVOS = [
  RAIZ,
  "tissSimpleTypesV4_03_00.xsd",
  "tissComplexTypesV4_03_00.xsd",
  "tissGuiasV4_03_00.xsd",
  "tissAssinaturaDigital_v1.01.xsd",
  "xmldsig-core-schema.xsd",
];

let cache: { fileName: string; contents: Uint8Array }[] | undefined;
// Os XSDs da ANS são ISO-8859-1: bytes crus preservam a declaração de encoding.
const carregar = () => {
  cache ??= ARQUIVOS.map((fileName) => ({
    fileName,
    contents: new Uint8Array(readFileSync(join(DIR, fileName))),
  }));
  return cache;
};

/** ValidadorXmlPort real: valida contra o XSD oficial TISS 4.03.00 com xmllint-wasm. */
export function criarValidadorXsd(): ValidadorXmlPort {
  return {
    async validar(xml) {
      const [schema, ...preload] = carregar();
      if (!schema) throw new Error("XSD raiz não encontrado");
      const r = await validateXML({
        xml: { fileName: "lote.xml", contents: xml },
        schema,
        preload,
      });
      return {
        valid: r.valid,
        erros: r.errors.map((e) => ({ mensagem: e.message, linha: e.loc?.lineNumber ?? null })),
      };
    },
  };
}
