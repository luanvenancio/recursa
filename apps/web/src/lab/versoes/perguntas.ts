import type { ItemFila } from "../../api";
import { contaDoItem } from "./documentos";

/**
 * A conferência dita como a faturista a faz: pelas perguntas que ela faria diante do
 * demonstrativo, da guia e do contrato, cada uma com a resposta e o que a sustenta. Tudo sai dos
 * fatos que o domínio montou, então ela não precisa abrir o original para ver o que procuraria.
 */
export type Marca = "ok" | "atencao";

export type Pergunta = {
  id: "pago" | "guia" | "clausula" | "prazo";
  pergunta: string;
  resposta: string;
  marca: Marca | "neutro";
  /** O que sustenta a resposta, em uma frase. */
  evidencia: string;
  /** A resposta como afirmação completa, para o resumo. */
  frase: string;
  fonteId?: string;
};

type Fato = {
  tipo: "fato" | "regra" | "clausula";
  id: string;
  descricao: string;
  dados?: Record<string, string | number> | undefined;
};

export type EntradaConferencia = {
  item: Pick<ItemFila, "guiaNumero" | "valorGlosado" | "codigoGlosa" | "diasRestantes">;
  fatos: readonly Fato[];
  formatar: (centavos: number) => string;
};

const curto = (s: string) => s.split("-").at(-1) ?? s;

const NOMES_DE_CAMPO: Readonly<Record<string, string>> = {
  numeroCarteira: "Número da carteira",
};

/** Nome de campo do XML em palavras de quem fatura ("numeroCarteira" → "Número da carteira"). */
export function nomeDoCampo(campo: string): string {
  const conhecido = NOMES_DE_CAMPO[campo];
  if (conhecido) return conhecido;
  const palavras = campo.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return palavras.charAt(0).toUpperCase() + palavras.slice(1);
}

/** Divergência de exemplo (campo obrigatório ausente), para ver o desenho do alerta. */
export function divergenciaSimulada(guiaNumero: string): Fato {
  return {
    tipo: "regra",
    id: `regra:campo_obrigatorio:${guiaNumero}:numeroCarteira`,
    descricao: `Campo obrigatório numeroCarteira ausente ou vazio na guia ${curto(guiaNumero)} (exemplo do protótipo).`,
  };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function ler(e: EntradaConferencia) {
  const { fatos, item } = e;
  const regras = fatos.filter((f) => f.tipo === "regra");
  return {
    glosa: fatos.find((f) => f.id.startsWith("fato:glosa:")),
    conta: contaDoItem(fatos),
    ausentes: regras
      .filter((f) => f.id.startsWith("regra:campo_obrigatorio:"))
      .map((f) => ({ id: f.id, nome: nomeDoCampo(f.id.split(":").at(-1) ?? "campo") })),
    atraso: regras.find((f) => f.id.startsWith("regra:prazo_envio:")),
    primeiraRegra: regras[0],
    doCodigo: fatos.find((f) => f.tipo === "clausula" && f.dados?.abrangencia === "codigo"),
    dias: item.diasRestantes,
  };
}

export function perguntasDe(e: EntradaConferencia): Pergunta[] {
  const l = ler(e);
  const { formatar: f, item } = e;
  const glosado = l.conta?.glosado ?? item.valorGlosado;

  const pct =
    l.conta && l.conta.faturado > 0 ? Math.round((glosado / l.conta.faturado) * 100) : null;
  const pago: Pergunta = l.conta
    ? {
        id: "pago",
        pergunta: "Quanto a operadora pagou?",
        resposta: `${f(l.conta.pago)} de ${f(l.conta.faturado)}`,
        marca: "neutro",
        evidencia: `Glosou ${f(glosado)}${pct === null ? "" : ` (${pct}% do apresentado)`}.`,
        frase: `A operadora pagou ${f(l.conta.pago)} de ${f(l.conta.faturado)}.`,
        ...(l.glosa ? { fonteId: l.glosa.id } : {}),
      }
    : {
        id: "pago",
        pergunta: "Quanto a operadora pagou?",
        resposta: `Glosou ${f(glosado)}`,
        marca: "neutro",
        evidencia: "A conta do demonstrativo não veio com este recurso.",
        frase: `A operadora glosou ${f(glosado)}.`,
        ...(l.glosa ? { fonteId: l.glosa.id } : {}),
      };

  const falhas = [
    ...l.ausentes.map((a) => `Falta ${a.nome}.`),
    ...(l.atraso ? ["O lote foi enviado fora do prazo."] : []),
  ];
  const guia: Pergunta =
    falhas.length === 0
      ? {
          id: "guia",
          pergunta: "A guia cumpre o contrato?",
          resposta: "Sim",
          marca: "ok",
          evidencia: "Nenhum campo exigido falta e o lote foi enviado no prazo.",
          frase: "A guia cumpre o contrato.",
        }
      : {
          id: "guia",
          pergunta: "A guia cumpre o contrato?",
          resposta: "Não",
          marca: "atencao",
          evidencia: falhas.join(" "),
          frase: `A guia tem erro da clínica: ${falhas
            .map((x) => x.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase()))
            .join("; ")}. A operadora pode ter razão.`,
          ...(l.primeiraRegra ? { fonteId: l.primeiraRegra.id } : {}),
        };

  const clausula: Pergunta = l.doCodigo
    ? {
        id: "clausula",
        pergunta: `O contrato prevê recurso para a glosa ${item.codigoGlosa}?`,
        resposta: "Sim",
        marca: "ok",
        evidencia: l.doCodigo.descricao,
        frase: `O contrato prevê recurso para a glosa ${item.codigoGlosa}.`,
        fonteId: l.doCodigo.id,
      }
    : {
        id: "clausula",
        pergunta: `O contrato prevê recurso para a glosa ${item.codigoGlosa}?`,
        resposta: "Não cita o código",
        marca: "atencao",
        evidencia: `Nenhuma cláusula do contrato nomeia a glosa ${item.codigoGlosa}.`,
        frase: `O contrato não cita a glosa ${item.codigoGlosa}.`,
      };

  const dias = l.dias;
  const prazo: Pergunta = {
    id: "prazo",
    pergunta: "Ainda dá tempo de recorrer?",
    resposta: dias < 0 ? "Não" : dias === 0 ? "Sim, hoje" : `Sim, ${plural(dias, "dia", "dias")}`,
    marca: dias <= 7 ? "atencao" : "ok",
    evidencia:
      dias < 0 ? "O prazo de recurso do contrato já passou." : "Prazo de recurso do contrato.",
    frase:
      dias < 0
        ? "O prazo de recurso já passou."
        : dias === 0
          ? "O prazo de recurso vence hoje."
          : `Faltam ${plural(dias, "dia", "dias")} para recorrer.`,
  };

  return [pago, guia, clausula, prazo];
}
