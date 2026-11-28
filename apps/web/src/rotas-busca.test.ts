/// <reference types="bun" />
import { expect, test } from "bun:test";
import { buscaGlosas } from "./rotas";

test("busca só com dígitos (guia, código) não se perde no link", () => {
  expect(buscaGlosas.parse({ busca: 1801 }).busca).toBe("1801");
  expect(buscaGlosas.parse({ busca: "ipe" }).busca).toBe("ipe");
  expect(buscaGlosas.parse({}).busca).toBeUndefined();
});
