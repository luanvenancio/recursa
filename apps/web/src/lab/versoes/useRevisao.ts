import { useEffect, useState } from "react";
import { abrirOuGerar } from "../../abrir-recurso";
import type { Cliente, ItemFila, Recurso, RegistroPagamento, Segmento } from "../../api";
import { mensagemDeErro } from "../../modelos";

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
}: {
  cliente: Cliente;
  item: ItemFila | null;
  /** Glosas na ordem da tabela. */
  fila: ItemFila[];
  onAbrir: (i: ItemFila) => void;
  onRespondido: () => void;
}) {
  const [fase, setFase] = useState<Fase>({ tipo: "montando" });
  /** Resposta da glosa enviada logo antes, mostrada no topo da próxima. */
  const [anterior, setAnterior] = useState<RegistroPagamento | null>(null);
  /** A API recusou o texto: a revisão continua aberta, com o que a faturista escreveu. */
  const [recusa, setRecusa] = useState<string | null>(null);
  const itemId = item?.itemId ?? null;
  const posicao = fila.findIndex((i) => i.itemId === itemId);
  const proxima = posicao >= 0 ? (fila[posicao + 1] ?? null) : null;
  const anteriorNaFila = posicao > 0 ? (fila[posicao - 1] ?? null) : null;

  useEffect(() => {
    if (itemId === null) return;
    let ativo = true;
    setFase({ tipo: "montando" });
    setRecusa(null);
    abrirOuGerar(cliente, itemId).then((r) => {
      if (!ativo) return;
      if (!r.ok) return setFase({ tipo: "erro", mensagem: mensagemDeErro(r.erro) });
      const recurso = r.recursos.find((x) => x.id === r.selecionado);
      if (!recurso) return setFase({ tipo: "erro", mensagem: "Recurso não encontrado." });
      setFase({ tipo: "pronto", recurso });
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
