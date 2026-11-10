import { describe, expect, test } from "bun:test";
import type { Glosa } from "../../../contracts";
import type { FatoCitavel } from "../../../domain/fatos-recurso/montar-fatos";
import { criarLlmFake } from "./llm-fake";

const glosa: Glosa = { itemId: "i1", guiaNumero: "G1", codigoGlosa: "1801", valorGlosado: 100 };
const fato = (id: string, descricao: string): FatoCitavel => ({
  tipo: "clausula",
  id,
  descricao,
  dados: {},
});

describe("pontuação das afirmações do redator fake", () => {
  test("descrição que já termina em ponto não ganha ponto duplicado", async () => {
    const saida = (await criarLlmFake().redigirRecurso({
      glosa,
      fatos: [
        fato("c1", "Prazo de 60 dias."),
        fato("c2", "Sem ponto final"),
        fato("c3", "Pergunta?"),
      ],
    })) as { carta: string; afirmacoes: { texto: string }[] };
    expect(saida.afirmacoes.map((a) => a.texto)).toEqual([
      "Cláusula contratual: Prazo de 60 dias.",
      "Cláusula contratual: Sem ponto final.",
      "Cláusula contratual: Pergunta?",
    ]);
    expect(saida.carta).not.toContain("..");
  });
});
