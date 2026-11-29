/// <reference types="bun" />
import { expect, test } from "bun:test";
import { buscaGlosas } from "./rotas";

test("busca só com dígitos (guia, código) não se perde no link", () => {
  expect(buscaGlosas.parse({ busca: 1801 }).busca).toBe("1801");
  expect(buscaGlosas.parse({ busca: "ipe" }).busca).toBe("ipe");
  expect(buscaGlosas.parse({}).busca).toBeUndefined();
});

test("motivo é código: ?motivo=1801 chega como número e volta a ser texto", () => {
  expect(buscaGlosas.parse({ motivo: 1801 }).motivo).toBe("1801");
  expect(buscaGlosas.parse({ motivo: "" }).motivo).toBeUndefined();
});

test("o corte não é mais filtro da URL: ?corte some", () => {
  expect("corte" in buscaGlosas.parse({ corte: 15000 })).toBe(false);
});
