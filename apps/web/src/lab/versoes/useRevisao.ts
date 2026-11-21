import { useLayoutEffect, useRef, useState } from "react";
import { abrirOuGerar } from "../../abrir-recurso";
import type { Cliente, ItemFila, Recurso, RegistroPagamento, Segmento } from "../../api";
import { mensagemDeErro } from "../../modelos";
import type { Aberto } from "../../recursos-cache";

/**
 * PROTÓTIPO (/lab/versoes). Estado e ações da revisão de um recurso, compartilhados pelo
 * painel lateral e pela página: abrir ou gerar o recurso, aprovar e enviar, e andar pela fila.
 */
export type Fase =
  | { tipo: "montando" }
  | { tipo: "pronto"; recurso: Recurso }
  | { tipo: "enviando"; recurso: Recurso }
  | { tipo: "respondido"; recurso: Recurso; registro: RegistroPagamento }
  | { tipo: "erro"; mensagem: string };

export function useRevisao({
  cliente,
  item,
  fila,
  onAbrir,
  onRespondido,
  abrir,
  pronto,
  aoEnviar,
}: {
  cliente: Cliente;
  item: ItemFila | null;
  /** Glosas na ordem da tabela. */
  fila: ItemFila[];
  onAbrir: (i: ItemFila) => void;
  onRespondido: () => void;
  /** Abre (ou gera) o recurso do item. Padrão: direto na API, sem cache. */
  abrir?: ((itemId: string) => Promise<Aberto>) | undefined;
  /** O recurso já em mãos (cache): a revisão abre pronta, sem "Montando…". */
  pronto?: ((itemId: string) => Recurso | undefined) | undefined;
  /** O recurso mudou na API (enviado): quem guarda cópia descarta. */
  aoEnviar?: ((itemId: string) => void) | undefined;
}) {
  const jaPronto = item ? pronto?.(item.itemId) : undefined;
  const [fase, setFase] = useState<Fase>(
    jaPronto ? { tipo: "pronto", recurso: jaPronto } : { tipo: "montando" },
  );
  const fontes = useRef({ abrir, pronto });
  fontes.current = { abrir, pronto };
  /** Resposta da glosa enviada logo antes, mostrada no topo da próxima. */
  const [anterior, setAnterior] = useState<RegistroPagamento | null>(null);
  /** A API recusou o texto: a revisão continua aberta, com o que a faturista escreveu. */
  const [recusa, setRecusa] = useState<string | null>(null);
  const itemId = item?.itemId ?? null;
  const posicao = fila.findIndex((i) => i.itemId === itemId);
  const proxima = posicao >= 0 ? (fila[posicao + 1] ?? null) : null;
  const anteriorNaFila = posicao > 0 ? (fila[posicao - 1] ?? null) : null;

  // Layout effect: ao trocar de glosa, a nova já entra pronta no mesmo quadro (sem piscar o
  // "Montando…"), o que importa para a view transition capturar a tela certa.
  useLayoutEffect(() => {
    if (itemId === null) return;
    let ativo = true;
    setRecusa(null);
    const cache = fontes.current.pronto?.(itemId);
    if (cache) {
      setFase({ tipo: "pronto", recurso: cache });
      return;
    }
    setFase({ tipo: "montando" });
    const carregar =
      fontes.current.abrir ??
      ((id: string) =>
        abrirOuGerar(cliente, id).then((r): Aberto => {
          if (!r.ok) return r;
          const recurso = r.recursos.find((x) => x.id === r.selecionado);
          return recurso
            ? { ok: true, recurso }
            : { ok: false, erro: { tipo: "recurso_nao_encontrado" } };
        }));
    carregar(itemId).then((r) => {
      if (!ativo) return;
      if (!r.ok) return setFase({ tipo: "erro", mensagem: mensagemDeErro(r.erro) });
      setFase({ tipo: "pronto", recurso: r.recurso });
    });
    return () => {
      ativo = false;
    };
  }, [cliente, itemId]);

  /**
   * Aprova o texto da faturista e envia; com `seguinte`, já abre a próxima glosa e deixa a
   * resposta no topo dela.
   */
  async function aprovarEEnviar(
    recurso: Recurso,
    justificativa: Segmento[],
    seguinte: ItemFila | null,
  ) {
    setFase({ tipo: "enviando", recurso });
    setAnterior(null);
    setRecusa(null);
    const aprovado = await cliente.aprovarRecurso(recurso.id, justificativa);
    if (!aprovado.ok) {
      if (aprovado.erro.tipo === "justificativa_invalida") {
        setRecusa(mensagemDeErro(aprovado.erro));
        return setFase({ tipo: "pronto", recurso });
      }
      return setFase({ tipo: "erro", mensagem: mensagemDeErro(aprovado.erro) });
    }
    const enviado = await cliente.enviarRecurso(recurso.id);
    if (!enviado.ok) return setFase({ tipo: "erro", mensagem: mensagemDeErro(enviado.erro) });
    aoEnviar?.(recurso.itemId);
    onRespondido();
    if (seguinte) {
      setAnterior(enviado.dados.registro);
      onAbrir(seguinte);
      return;
    }
    setFase({
      tipo: "respondido",
      recurso: enviado.dados.recurso,
      registro: enviado.dados.registro,
    });
  }

  /** Vai para outra glosa sem enviar. */
  function ir(destino: ItemFila) {
    setAnterior(null);
    onAbrir(destino);
  }

  return {
    fase,
    anterior,
    recusa,
    limparAnterior: () => setAnterior(null),
    recurso: "recurso" in fase ? fase.recurso : null,
    aguardando: fase.tipo === "pronto" || fase.tipo === "enviando",
    posicao,
    proxima,
    anteriorNaFila,
    aprovarEEnviar,
    ir,
  };
}
