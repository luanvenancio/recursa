/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { marcarTeclado, tiposDaTransicao } from "./transicao";

const ir = (de: string | undefined, para: string, agora: number, pathChanged = true) =>
  tiposDaTransicao(
    {
      fromLocation: de === undefined ? undefined : { pathname: de },
      toLocation: { pathname: para },
      pathChanged,
    },
    agora,
  );

describe("quando a troca de tela anima", () => {
  test("abrir a glosa, voltar à fila e trocar de seção pelo mouse: fade", () => {
    expect(ir("/glosas", "/glosas/i-1", 10_000)).toEqual(["fade"]);
    expect(ir("/lab/glosas/i-1", "/lab/glosas", 10_000)).toEqual(["fade"]);
    expect(ir("/glosas", "/pagamentos", 10_000)).toEqual(["fade"]);
  });

  test("de uma glosa para outra não anima, nem pelo mouse", () => {
    expect(ir("/glosas/a", "/glosas/b", 10_000)).toBe(false);
  });

  test("mudança só de busca não anima", () => {
    expect(ir("/glosas", "/glosas", 10_000, false)).toBe(false);
  });

  test("logo depois de um atalho de teclado não anima; passada a janela, volta a animar", () => {
    marcarTeclado(20_000);
    expect(ir("/glosas", "/glosas/a", 20_050)).toBe(false);
    expect(ir("/glosas", "/glosas/a", 20_500)).toEqual(["fade"]);
  });
});
