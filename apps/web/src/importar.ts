import type { ErroApi, ItemDemonstrativo, ResultadoLote } from "./api";
import { lerDemonstrativo } from "./demonstrativo";
import { mensagemDeErro } from "./modelos";

/**
 * "Importar lote": leitura local dos dois arquivos, tradução dos erros do servidor e a
 * máquina de estados do painel. Tudo puro: o componente só despacha eventos e desenha.
 */

// ---------------------------------------------------------------- leitura local

/** O que dá para ler de um XML TISS no navegador, antes de enviar. */
export type LoteLido = {
  numeroLote: string;
  registroANS: string | null;
  /** "2026-10", tirada da data de execução dos procedimentos. */
  competencia: string | null;
  guias: string[];
  /** Soma de valorTotalGeral das guias, em centavos. */
  valorFaturado: number;
};

export type DemonstrativoLido = {
  itens: ItemDemonstrativo[];
  linhas: number;
  valorPago: number;
  comGlosa: number;
  guias: string[];
};

const tag = (nome: string) => new RegExp(`<(?:\\w+:)?${nome}>([^<]*)</(?:\\w+:)?${nome}>`, "g");
const todos = (xml: string, nome: string) => [...xml.matchAll(tag(nome))].map((m) => m[1] ?? "");
const centavos = (texto: string) => Math.round(Number(texto) * 100);

/**
 * Leitura rasa do lote: não valida nada (isso é o XSD, no servidor), só tira o que a
 * faturista precisa ver para saber que pegou o arquivo certo. Arquivo que nem parece TISS
 * volta como erro, para trocar antes de enviar.
 */
export function lerLoteXml(
  xml: string,
): { ok: true; lote: LoteLido } | { ok: false; mensagem: string } {
  if (!/<(?:\w+:)?mensagemTISS[\s>]/.test(xml)) {
    return { ok: false, mensagem: "não parece um XML TISS (falta mensagemTISS)." };
  }
  const guias = todos(xml, "numeroGuiaPrestador");
  const valores = todos(xml, "valorTotalGeral").map(centavos);
  const data = todos(xml, "dataExecucao")[0] ?? null;
  return {
    ok: true,
    lote: {
      numeroLote: todos(xml, "numeroLote")[0] ?? "",
      registroANS: todos(xml, "registroANS")[0] ?? null,
      competencia: data && /^\d{4}-\d{2}/.test(data) ? data.slice(0, 7) : null,
      guias,
      valorFaturado: valores.every(Number.isFinite) ? valores.reduce((s, v) => s + v, 0) : 0,
    },
  };
}

export function lerDemonstrativoJson(
  texto: string,
): { ok: true; demonstrativo: DemonstrativoLido } | { ok: false; mensagem: string } {
  const lido = lerDemonstrativo(texto);
  if (!lido.ok) return lido;
  return { ok: true, demonstrativo: resumirDemonstrativo(lido.itens) };
}

export function resumirDemonstrativo(itens: ItemDemonstrativo[]): DemonstrativoLido {
  return {
    itens,
    linhas: itens.length,
    valorPago: itens.reduce((s, i) => s + i.valorPago, 0),
    comGlosa: itens.filter((i) => i.codigoGlosa).length,
    guias: [...new Set(itens.map((i) => i.guiaNumero))],
  };
}

/** Os dois arquivos falam do mesmo lote? Conta guias do lote achadas no demonstrativo. */
export type Cruzamento = { guiasLote: number; noDemonstrativo: number; estranhas: number };

export function cruzar(lote: LoteLido, dem: DemonstrativoLido): Cruzamento {
  const doLote = new Set(lote.guias);
  const doDem = new Set(dem.guias);
  return {
    guiasLote: doLote.size,
    noDemonstrativo: [...doLote].filter((g) => doDem.has(g)).length,
    estranhas: [...doDem].filter((g) => !doLote.has(g)).length,
  };
}

/** Nenhuma guia em comum: é quase certo que o demonstrativo é de outro lote. */
export const naoCombinam = (c: Cruzamento) => c.guiasLote > 0 && c.noDemonstrativo === 0;

// ---------------------------------------------------------------- tradução dos erros

const CAMPOS: Record<string, string> = {
  numeroGuiaPrestador: "número da guia",
  valorUnitario: "valor unitário",
  valorTotal: "valor total",
  valorTotalGeral: "valor total da guia",
  Padrao: "versão do padrão TISS",
  indicacaoClinica: "indicação clínica",
  numeroCarteira: "número da carteira",
  registroANS: "registro ANS da operadora",
  codigoProcedimento: "código do procedimento",
  dataExecucao: "data de execução",
};
export const nomeCampo = (c: string) => CAMPOS[c] ?? c;

/** Tira o namespace `{http://...}` dos nomes; o conjunto `{'4.02.00', ...}` fica. */
const semNs = (s: string) => s.replace(/\{[a-z]+:\/\/[^}]*\}/g, "");

export type Problema = {
  /** Número da guia, ou null quando o problema é do lote inteiro. */
  guia: string | null;
  campo: string | null;
  /** Frase em português para a faturista. */
  texto: string;
  /** Mensagem original (xmllint ou regra), para quem vai corrigir o arquivo. */
  tecnico: string;
};

/** Mensagem do xmllint → frase. O que não reconhece passa adiante sem mudar. */
export function traduzirXsd(mensagem: string): { campo: string | null; texto: string } {
  const m = semNs(mensagem);
  const elemento = /Element '([^']+)'/.exec(m)?.[1] ?? null;
  const falta = /Missing child element\(s\)\. Expected is \( ([^ )]+)/.exec(m)?.[1];
  if (falta) return { campo: falta, texto: `Falta o ${nomeCampo(falta)}.` };
  const valor = /'([^']*)' is not a valid value/.exec(m)?.[1];
  if (valor !== undefined && elemento) {
    return {
      campo: elemento,
      texto: `O ${nomeCampo(elemento)} "${valor}" não está no formato aceito.`,
    };
  }
  const fora = /The value '([^']*)' is not an element of the set \{([^}]*)\}/.exec(m);
  if (fora && elemento) {
    const aceitos = (fora[2] ?? "")
      .replaceAll("'", "")
      .split(",")
      .map((s) => s.trim());
    return {
      campo: elemento,
      texto: `A ${nomeCampo(elemento)} "${fora[1]}" não é aceita. Use ${aceitos.at(-1)}.`,
    };
  }
  const inesperado = /This element is not expected\. Expected is \( ([^ )]+)/.exec(m)?.[1];
  if (inesperado && elemento) {
    return {
      campo: elemento,
      texto: `O ${nomeCampo(elemento)} está fora de ordem: antes dele deveria vir ${nomeCampo(inesperado)}.`,
    };
  }
  if (/parser error/i.test(m)) {
    return { campo: null, texto: "O arquivo está incompleto ou corrompido." };
  }
  return { campo: elemento, texto: m.replace(/^Schemas validity error : /, "") };
}

export type Rejeicao = {
  motivo: "xsd" | "contrato" | "ilegivel";
  problemas: Problema[];
  /** Cada etapa da conferência e se passou: a tela mostra até onde o lote chegou. */
  etapas: { nome: string; ok: boolean | null }[];
};

/** Resposta de POST /lotes recusada → lista de problemas por guia, em português. */
export function rejeicaoDe(r: ResultadoLote): Rejeicao {
  if (!r.xsd.valid || r.leitura) {
    const ilegivel =
      r.leitura?.tipo === "xml_malformado" || (r.xsd.valid && r.leitura !== undefined);
    // O parser do servidor costuma achar a guia do valor inválido; o xmllint, não.
    const guiaDaLeitura = r.leitura?.guiaNumero ?? null;
    const problemas: Problema[] = ilegivel
      ? [
          {
            guia: null,
            campo: null,
            texto:
              r.leitura?.tipo === "xml_malformado"
                ? "O arquivo está incompleto ou corrompido: o XML não fecha."
                : "O arquivo não tem a estrutura de um lote TISS.",
            tecnico: r.leitura?.detalhe ?? r.xsd.erros.map((e) => e.mensagem).join("\n"),
          },
        ]
      : r.xsd.erros
          .filter((e) => e.linha !== null || r.xsd.erros.length === 1)
          .map((e) => {
            const t = traduzirXsd(e.mensagem);
            const daLeitura = guiaDaLeitura && t.campo === r.leitura?.campo;
            return {
              guia: daLeitura ? guiaDaLeitura : null,
              campo: t.campo,
              texto: t.texto,
              tecnico: e.mensagem,
            };
          });
    return {
      motivo: ilegivel ? "ilegivel" : "xsd",
      problemas,
      etapas: [
        { nome: "Padrão TISS 4.03.00", ok: false },
        { nome: "Contrato da operadora", ok: null },
        { nome: "Conciliação", ok: null },
      ],
    };
  }
  return {
    motivo: "contrato",
    problemas: r.violacoes.map((v) => ({
      guia: v.guiaNumero ?? null,
      campo: v.campo ?? null,
      texto:
        v.regra === "prazo_envio"
          ? "O lote foi enviado depois do prazo de envio do contrato."
          : `Falta a ${nomeCampo(v.campo ?? "")}, que o contrato exige.`,
      tecnico: v.detalhe,
    })),
    etapas: [
      { nome: "Padrão TISS 4.03.00", ok: true },
      { nome: "Contrato da operadora", ok: false },
      { nome: "Conciliação", ok: null },
    ],
  };
}

/** Problemas agrupados: primeiro os do lote inteiro, depois por guia, na ordem do arquivo. */
export function agruparPorGuia(
  ps: readonly Problema[],
): { guia: string | null; itens: Problema[] }[] {
  const grupos = new Map<string | null, Problema[]>();
  for (const p of [...ps].sort((a, b) => (a.guia === null ? -1 : b.guia === null ? 1 : 0))) {
    grupos.set(p.guia, [...(grupos.get(p.guia) ?? []), p]);
  }
  return [...grupos].map(([guia, itens]) => ({ guia, itens }));
}

/** Texto para copiar ou baixar e mandar a quem corrige o arquivo no faturamento. */
export function relatorio(arquivo: string, rej: Rejeicao): string {
  const titulo = {
    xsd: "fora do padrão TISS 4.03.00",
    contrato: "fora das regras do contrato da operadora",
    ilegivel: "ilegível",
  }[rej.motivo];
  const linhas = [`Lote ${arquivo}: ${titulo}.`, ""];
  for (const g of agruparPorGuia(rej.problemas)) {
    linhas.push(g.guia ? `Guia ${g.guia}` : "Lote inteiro");
    for (const p of g.itens) linhas.push(`  - ${p.texto}`, `    (${p.tecnico})`);
    linhas.push("");
  }
  return linhas.join("\n").trimEnd();
}

// ---------------------------------------------------------------- máquina de estados

export type Arquivo<T> = { nome: string; dados: T };

export type Fase =
  | { tipo: "editando" }
  | { tipo: "conferindo" }
  | { tipo: "rejeitado"; rejeicao: Rejeicao }
  | { tipo: "duplicado"; loteId: string }
  | { tipo: "falha"; mensagem: string }
  | { tipo: "ressalvas"; loteId: string; semCorrespondencia: number }
  | { tipo: "aceito"; loteId: string };

export type EstadoImportar = {
  /** O texto do XML vai junto: é ele que segue para o servidor. */
  xml: (Arquivo<LoteLido> & { texto: string }) | null;
  dem: Arquivo<DemonstrativoLido> | null;
  /** Arquivo recusado na leitura local (extensão errada, JSON fora do formato). */
  invalido: { nome: string; mensagem: string } | null;
  fase: Fase;
  /** Cada mudança de arquivo invalida a resposta de um envio ainda em andamento. */
  versao: number;
};

export type EventoImportar =
  | { tipo: "xml"; nome: string; texto: string }
  | { tipo: "dem"; nome: string; texto: string }
  | { tipo: "invalido"; nome: string; mensagem: string }
  | { tipo: "remover"; qual: "xml" | "dem" }
  | {
      tipo: "exemplo";
      nome: string;
      xml: string;
      demonstrativo: ItemDemonstrativo[];
    }
  | { tipo: "enviar" }
  | { tipo: "resposta"; versao: number; resultado: ResultadoLote }
  | { tipo: "erro"; versao: number; erro: ErroApi }
  | { tipo: "voltar" };

export const inicial: EstadoImportar = {
  xml: null,
  dem: null,
  invalido: null,
  fase: { tipo: "editando" },
  versao: 0,
};

/** Estado de tela derivado: o que o rodapé e a lista de arquivos mostram. */
export type Situacao = "vazio" | "parcial" | "nao_combinam" | "pronto";

export function situacao(e: EstadoImportar): Situacao {
  if (!e.xml && !e.dem) return "vazio";
  if (!e.xml || !e.dem) return "parcial";
  return naoCombinam(cruzar(e.xml.dados, e.dem.dados)) ? "nao_combinam" : "pronto";
}

/** Reenviar o mesmo arquivo recusado daria o mesmo erro: só depois de trocar algum. */
export const podeEnviar = (e: EstadoImportar) =>
  e.fase.tipo !== "conferindo" &&
  e.fase.tipo !== "rejeitado" &&
  e.fase.tipo !== "duplicado" &&
  e.xml !== null &&
  e.dem !== null;

/** Troca de arquivo: volta a editar e descarta resposta pendente. */
const editar = (e: EstadoImportar, mudanca: Partial<EstadoImportar>): EstadoImportar => ({
  ...e,
  invalido: null,
  ...mudanca,
  fase: { tipo: "editando" },
  versao: e.versao + 1,
});

export function transicao(e: EstadoImportar, ev: EventoImportar): EstadoImportar {
  switch (ev.tipo) {
    case "xml": {
      const r = lerLoteXml(ev.texto);
      return r.ok
        ? editar(e, { xml: { nome: ev.nome, dados: r.lote, texto: ev.texto } })
        : editar(e, { invalido: { nome: ev.nome, mensagem: r.mensagem } });
    }
    case "dem": {
      const r = lerDemonstrativoJson(ev.texto);
      return r.ok
        ? editar(e, { dem: { nome: ev.nome, dados: r.demonstrativo } })
        : editar(e, { invalido: { nome: ev.nome, mensagem: r.mensagem } });
    }
    case "invalido":
      return editar(e, { invalido: { nome: ev.nome, mensagem: ev.mensagem } });
    case "remover":
      return editar(e, { [ev.qual]: null });
    case "exemplo": {
      const r = lerLoteXml(ev.xml);
      if (!r.ok) return editar(e, { invalido: { nome: ev.nome, mensagem: r.mensagem } });
      return editar(e, {
        xml: { nome: `${ev.nome}.xml`, dados: r.lote, texto: ev.xml },
        dem: { nome: `${ev.nome}.json`, dados: resumirDemonstrativo(ev.demonstrativo) },
      });
    }
    case "enviar":
      return podeEnviar(e) ? { ...e, fase: { tipo: "conferindo" } } : e;
    case "resposta": {
      if (ev.versao !== e.versao || e.fase.tipo !== "conferindo") return e;
      const r = ev.resultado;
      if (!r.aceito) return { ...e, fase: { tipo: "rejeitado", rejeicao: rejeicaoDe(r) } };
      const loteId = r.lote?.id ?? e.xml?.dados.numeroLote ?? "";
      const sem = r.conciliacao?.demonstrativoSemCorrespondencia.length ?? 0;
      return {
        ...e,
        fase:
          sem > 0
            ? { tipo: "ressalvas", loteId, semCorrespondencia: sem }
            : { tipo: "aceito", loteId },
      };
    }
    case "erro": {
      if (ev.versao !== e.versao || e.fase.tipo !== "conferindo") return e;
      if (ev.erro.tipo === "lote_ja_existe") {
        return { ...e, fase: { tipo: "duplicado", loteId: e.xml?.dados.numeroLote ?? "" } };
      }
      return { ...e, fase: { tipo: "falha", mensagem: mensagemDeErro(ev.erro) } };
    }
    case "voltar":
      return { ...e, fase: { tipo: "editando" } };
  }
}
