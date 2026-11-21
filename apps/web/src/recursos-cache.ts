import { abrirOuGerar } from "./abrir-recurso";
import type { Cliente, ErroApi, Recurso } from "./api";

type ClienteMinimo = Pick<Cliente, "recursos" | "gerarRecurso">;

export type Aberto = { ok: true; recurso: Recurso } | { ok: false; erro: ErroApi };

/**
 * Recursos já abertos, por item da fila. Serve para a revisão aparecer pronta:
 * - `abrir` gera o recurso se ainda não existe (POST, chama o LLM). Só é chamado por intenção
 *   clara: o clique na glosa ou a próxima da fila enquanto a faturista revisa a atual.
 * - `aquecer` só lê (GET /recursos). É o que roda no hover da tabela: passar o mouse
 *   não gera recurso nenhum, mas deixa pronto o que já existe.
 * Falhas não ficam guardadas: a próxima tentativa chama a API de novo.
 */
export function criarCacheRecursos(cliente: ClienteMinimo, agora: () => number = Date.now) {
  const prontos = new Map<string, Recurso>();
  const emCurso = new Map<string, Promise<Aberto>>();
  let leitura: { em: number; promessa: Promise<void> } | null = null;
  /** Leituras dentro desta janela reaproveitam a anterior (hover em várias linhas seguidas). */
  const JANELA_MS = 5_000;

  function abrir(itemId: string): Promise<Aberto> {
    const ja = prontos.get(itemId);
    if (ja) return Promise.resolve({ ok: true, recurso: ja });
    const corrente = emCurso.get(itemId);
    if (corrente) return corrente;
    const promessa = abrirOuGerar(cliente, itemId).then((r): Aberto => {
      emCurso.delete(itemId);
      if (!r.ok) return r;
      const recurso = r.recursos.find((x) => x.id === r.selecionado);
      if (!recurso) return { ok: false, erro: { tipo: "recurso_nao_encontrado" } };
      prontos.set(itemId, recurso);
      return { ok: true, recurso };
    });
    emCurso.set(itemId, promessa);
    return promessa;
  }

  function aquecer(): Promise<void> {
    if (leitura && agora() - leitura.em < JANELA_MS) return leitura.promessa;
    const promessa = cliente.recursos().then((r) => {
      if (!r.ok) {
        leitura = null;
        return;
      }
      for (const recurso of r.dados.recursos) {
        if (!prontos.has(recurso.itemId)) prontos.set(recurso.itemId, recurso);
      }
    });
    leitura = { em: agora(), promessa };
    return promessa;
  }

  return {
    abrir,
    aquecer,
    /** O recurso já em mãos, sem esperar nada. */
    pronto: (itemId: string): Recurso | undefined => prontos.get(itemId),
    /** O recurso mudou na API (aprovado, enviado): a próxima abertura relê. */
    esquecer: (itemId: string) => {
      prontos.delete(itemId);
      leitura = null;
    },
    limpar: () => {
      prontos.clear();
      emCurso.clear();
      leitura = null;
    },
  };
}

export type CacheRecursos = ReturnType<typeof criarCacheRecursos>;
