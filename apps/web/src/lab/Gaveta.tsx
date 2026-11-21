import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { abrirOuGerar } from "../abrir-recurso";
import type { Cliente, ItemFila, Recurso, RegistroPagamento } from "../api";
import { formatarReais, rotuloOperadora } from "../modelo-fila";
import { mensagemDeErro } from "../modelos";
import { motivoDe } from "./motivos";

type Fase =
  | { tipo: "montando" }
  | { tipo: "pronto"; recurso: Recurso }
  | { tipo: "enviando"; recurso: Recurso }
  | { tipo: "respondido"; recurso: Recurso; registro: RegistroPagamento }
  | { tipo: "erro"; mensagem: string };

type Fato = NonNullable<Recurso["fatos"]>[number];

/** De onde vem cada fato, em palavras de quem fatura. */
const ORIGEM: Record<Fato["tipo"], string> = {
  fato: "Lote",
  regra: "Regra do contrato",
  clausula: "Contrato",
};

/**
 * Frases do recurso, escritas só com o que o sistema sabe (fatos do domínio). Cada uma
 * mostra de onde vem. Nenhuma afirmação nova: o texto só apresenta os fatos.
 */
export function afirmacoes(item: ItemFila, fatos: readonly Fato[]) {
  const linhas: { texto: string; origem: string; id: string }[] = [];
  const glosa = fatos.find((f) => f.id.startsWith("fato:glosa:"));
  const procedimento = fatos
    .find((f) => f.id.startsWith("fato:item:"))
    ?.descricao.match(/procedimento (\S+)\)/)?.[1];
  if (glosa) {
    linhas.push({
      id: glosa.id,
      origem: "Demonstrativo",
      texto: `A operadora glosou ${formatarReais(item.valorGlosado)}${
        procedimento ? ` do procedimento ${procedimento}` : ""
      } com o código ${item.codigoGlosa}: ${motivoDe(item.codigoGlosa).toLowerCase()}.`,
    });
  }
  const guia = fatos.find((f) => f.id.startsWith("fato:guia:"));
  if (guia) {
    const numero = item.guiaNumero.split("-").at(-1);
    const lote = item.loteId.split("-").at(-1);
    linhas.push({
      id: guia.id,
      origem: ORIGEM.fato,
      texto: `Procedimento faturado na guia ${numero}, ${lote === undefined ? "" : `${lote.replace("lote", "lote ")}, `}da ${rotuloOperadora(item.operadoraId)}.`,
    });
  }
  for (const f of fatos.filter((x) => x.tipo !== "fato")) {
    linhas.push({ id: f.id, origem: ORIGEM[f.tipo], texto: f.descricao });
  }
  return linhas;
}

const prazo = (dias: number) =>
  dias === 0 ? "vence hoje" : `vence em ${dias} ${dias === 1 ? "dia" : "dias"}`;

const botao =
  "rounded-md bg-tinta px-5 py-2.5 text-sm font-semibold text-white hover:bg-tinta/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 disabled:cursor-wait disabled:bg-suave";

export function Gaveta({
  item,
  cliente,
  onFechar,
  onRespondido,
}: {
  item: ItemFila | null;
  cliente: Cliente;
  onFechar: () => void;
  /** Chamado depois que a operadora responde (para o painel atualizar os números). */
  onRespondido: () => void;
}) {
  const [fase, setFase] = useState<Fase>({ tipo: "montando" });
  const itemId = item?.itemId ?? null;

  useEffect(() => {
    if (itemId === null) return;
    let ativo = true;
    setFase({ tipo: "montando" });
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

  // A faturista aprova com este clique; o envio só acontece depois da aprovação.
  async function aprovarEEnviar(recurso: Recurso) {
    setFase({ tipo: "enviando", recurso });
    const aprovado = await cliente.aprovarRecurso(recurso.id);
    if (!aprovado.ok) return setFase({ tipo: "erro", mensagem: mensagemDeErro(aprovado.erro) });
    const enviado = await cliente.enviarRecurso(recurso.id);
    if (!enviado.ok) return setFase({ tipo: "erro", mensagem: mensagemDeErro(enviado.erro) });
    setFase({
      tipo: "respondido",
      recurso: enviado.dados.recurso,
      registro: enviado.dados.registro,
    });
    onRespondido();
  }

  const recurso = "recurso" in fase ? fase.recurso : null;
  const aguardandoAprovacao = fase.tipo === "pronto" || fase.tipo === "enviando";

  return (
    <Dialog.Root open={item !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="lab-overlay fixed inset-0 z-40 bg-tinta/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="lab-gaveta fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-white shadow-xl focus:outline-none"
        >
          {item ? (
            <>
              <header className="border-b border-linha px-6 py-5">
                <Dialog.Title className="text-xl font-semibold text-tinta">
                  {formatarReais(item.valorGlosado)} glosados pela{" "}
                  {rotuloOperadora(item.operadoraId)}
                </Dialog.Title>
                <p className="mt-1 text-sm text-suave">
                  {motivoDe(item.codigoGlosa)}, código {item.codigoGlosa}. O prazo para recorrer{" "}
                  {prazo(item.diasRestantes)}.
                </p>
                <p className="mt-1 text-sm text-suave">
                  Chance de recuperar de {Math.round(item.chance * 100)}%, pelo motivo da glosa,
                  pelo histórico com a operadora e pela reincidência.
                </p>
              </header>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                {fase.tipo === "montando" ? (
                  <output className="block text-sm text-suave">
                    Montando o recurso com os fatos da guia…
                  </output>
                ) : null}

                {fase.tipo === "erro" ? (
                  <p role="alert" className="rounded-md bg-perda/10 p-4 text-sm text-perda">
                    {fase.mensagem}
                  </p>
                ) : null}

                {fase.tipo === "respondido" ? <Resposta fase={fase} /> : null}

                {recurso ? (
                  <>
                    <h3
                      className={`text-sm font-semibold text-tinta ${fase.tipo === "respondido" ? "mt-8" : ""}`}
                    >
                      O que o recurso afirma
                    </h3>
                    <ul className="mt-3 divide-y divide-linha">
                      {afirmacoes(item, recurso.fatos ?? []).map((a) => (
                        <li key={a.id} className="py-3">
                          <p className="text-sm text-tinta">{a.texto}</p>
                          <p className="mt-1 text-xs text-suave">Fonte: {a.origem}</p>
                        </li>
                      ))}
                    </ul>
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer font-medium text-tinta underline-offset-4 hover:underline">
                        Ver a carta completa
                      </summary>
                      <div className="mt-3 space-y-2 rounded-md bg-papel p-4 text-sm leading-relaxed text-tinta">
                        {recurso.carta.split("\n").map((p, i) => (
                          <p key={`${i}-${p.slice(0, 12)}`}>{p}</p>
                        ))}
                      </div>
                    </details>
                  </>
                ) : null}
              </div>

              <footer className="border-t border-linha px-6 py-4">
                {recurso && aguardandoAprovacao ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-xs text-xs text-suave">
                      Nada sai sem a sua aprovação. O envio é simulado: nenhuma operadora real é
                      contatada.
                    </p>
                    <button
                      type="button"
                      className={botao}
                      disabled={fase.tipo === "enviando"}
                      onClick={() => void aprovarEEnviar(recurso)}
                    >
                      {fase.tipo === "enviando" ? "Enviando…" : "Aprovar e enviar"}
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <Dialog.Close className="rounded-md border border-linha px-5 py-2.5 text-sm font-semibold text-tinta hover:bg-papel focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta">
                      {fase.tipo === "respondido" ? "Voltar à fila" : "Fechar"}
                    </Dialog.Close>
                  </div>
                )}
              </footer>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Resposta({ fase }: { fase: Extract<Fase, { tipo: "respondido" }> }) {
  const { recurso, registro } = fase;
  const pago = (recurso.valorPago ?? 0) > 0;
  return (
    <section aria-live="polite" className="rounded-md border border-linha p-5">
      <h3 className={`text-lg font-semibold ${pago ? "text-ganho" : "text-perda"}`}>
        {pago
          ? `A operadora pagou ${formatarReais(registro.valorPago)}`
          : "A operadora negou o recurso"}
      </h3>
      {pago ? (
        <dl className="mt-4 space-y-2 text-sm text-tinta">
          <div className="flex justify-between">
            <dt>Taxa de êxito ({Number((registro.taxaExito * 100).toFixed(1))}% do valor pago)</dt>
            <dd className="tabular-nums">{formatarReais(registro.taxaRegistrada)}</dd>
          </div>
          <div className="flex justify-between border-t border-linha pt-2 font-semibold">
            <dt>Fica para a clínica</dt>
            <dd className="tabular-nums">
              {formatarReais(registro.valorPago - registro.taxaRegistrada)}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2 text-sm text-suave">Nada foi pago, então não há taxa de êxito.</p>
      )}
    </section>
  );
}
