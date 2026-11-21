import { animate } from "motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Fila, type ItemFila, type PagamentoDetalhado, criarCliente } from "../api";
import { formatarReais, rotuloOperadora } from "../modelo-fila";
import { mensagemDeErro } from "../modelos";
import { Gaveta } from "./Gaveta";
import { calcularDinheiro, fatias } from "./dinheiro";
import { motivoDe } from "./motivos";

/**
 * PROTÓTIPO DESCARTÁVEL (rota /lab). Valida a ideia: um painel que mostra onde está o
 * dinheiro das glosas e uma fila enxuta, com o recurso numa gaveta. Usa a API de demo.
 */
const cliente = criarCliente();

const reais = (centavos: number) =>
  formatarReais(Math.round(centavos / 100) * 100).replace(",00", "");

/** Número que "conta" até o novo valor; sem animação se a pessoa pediu menos movimento. */
function Valor({ centavos }: { centavos: number }) {
  const [v, setV] = useState(centavos);
  const atual = useRef(centavos);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      atual.current = centavos;
      setV(centavos);
      return;
    }
    const a = animate(atual.current, centavos, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (x) => {
        atual.current = x;
        setV(x);
      },
    });
    return () => a.stop();
  }, [centavos]);
  return <span className="tabular-nums">{reais(v)}</span>;
}

const prazo = (dias: number) =>
  dias === 0 ? "vence hoje" : `vence em ${dias} ${dias === 1 ? "dia" : "dias"}`;

function Linha({ item, onAbrir }: { item: ItemFila; onAbrir: (i: ItemFila) => void }) {
  const urgente = item.diasRestantes <= 7;
  return (
    <li className="flex flex-col gap-2 py-4 sm:grid sm:grid-cols-[8rem_1fr_9rem_7.5rem] sm:items-center sm:gap-x-4">
      <p className="text-lg font-semibold tabular-nums text-tinta sm:text-right">
        {formatarReais(item.valorGlosado)}
      </p>
      <div>
        <p className="text-sm font-medium text-tinta">{motivoDe(item.codigoGlosa)}</p>
        <p className="text-xs text-suave">
          {rotuloOperadora(item.operadoraId)}, guia {item.guiaNumero.split("-").at(-1)}
        </p>
      </div>
      <p className={`text-sm ${urgente ? "font-medium text-alerta" : "text-suave"}`}>
        {prazo(item.diasRestantes)}
      </p>
      <button
        type="button"
        onClick={() => onAbrir(item)}
        className="rounded-md border border-tinta px-4 py-2 text-sm font-semibold text-tinta hover:bg-tinta hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2 sm:justify-self-end"
      >
        Recorrer
      </button>
    </li>
  );
}

export function Lab() {
  const [fila, setFila] = useState<Fila | null>(null);
  const [pagamentos, setPagamentos] = useState<PagamentoDetalhado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ItemFila | null>(null);
  const [operadoraId, setOperadoraId] = useState<string | null>(null);
  const [visiveis, setVisiveis] = useState(6);
  const [reiniciando, setReiniciando] = useState(false);
  const valoresIniciais = useRef(new Map<string, number>());

  const carregar = useCallback(async () => {
    const [f, p] = await Promise.all([cliente.fila(), cliente.pagamentos()]);
    if (!f.ok) return setErro(mensagemDeErro(f.erro));
    if (!p.ok) return setErro(mensagemDeErro(p.erro));
    for (const i of [...f.dados.ativa, ...f.dados.expirados]) {
      if (!valoresIniciais.current.has(i.itemId)) {
        valoresIniciais.current.set(i.itemId, i.valorGlosado);
      }
    }
    setErro(null);
    setFila(f.dados);
    setPagamentos(p.dados.pagamentos);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function reiniciar() {
    setReiniciando(true);
    const r = await cliente.reiniciarDemo();
    setReiniciando(false);
    if (!r.ok) return setErro(mensagemDeErro(r.erro));
    valoresIniciais.current.clear();
    setAberto(null);
    setOperadoraId(null);
    setVisiveis(6);
    await carregar();
  }

  const d = useMemo(
    () => (fila ? calcularDinheiro(fila, pagamentos, valoresIniciais.current) : null),
    [fila, pagamentos],
  );
  const partes = d ? fatias(d) : null;

  const operadoras = useMemo(() => {
    const por = new Map<string, number>();
    for (const i of fila?.ativa ?? []) por.set(i.operadoraId, (por.get(i.operadoraId) ?? 0) + 1);
    return [...por];
  }, [fila]);
  const lista = (fila?.ativa ?? []).filter((i) => !operadoraId || i.operadoraId === operadoraId);

  return (
    <div
      className="min-h-screen bg-papel text-tinta"
      style={{ fontFamily: '"Public Sans", "Segoe UI", system-ui, sans-serif' }}
    >
      <div className="mx-auto max-w-4xl px-5 pb-24 pt-6 sm:px-8">
        <header className="flex items-center justify-between">
          <p className="text-lg font-semibold">
            Recursa <span className="ml-2 text-xs font-normal text-suave">protótipo</span>
          </p>
          <button
            type="button"
            onClick={() => void reiniciar()}
            disabled={reiniciando}
            className="rounded-md px-3 py-1.5 text-sm text-suave hover:bg-white hover:text-tinta focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta disabled:cursor-wait"
          >
            {reiniciando ? "Reiniciando…" : "Reiniciar demo"}
          </button>
        </header>

        {erro ? (
          <p role="alert" className="mt-8 rounded-md bg-perda/10 p-4 text-sm text-perda">
            {erro}
          </p>
        ) : null}

        {d && partes ? (
          <>
            <section className="mt-12" aria-labelledby="titulo-dinheiro">
              <h1
                id="titulo-dinheiro"
                className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl"
              >
                {d.emJogo > 0 ? (
                  <>
                    <Valor centavos={d.emJogo} /> em glosas ainda podem ser recuperados
                  </>
                ) : (
                  "Todas as glosas dentro do prazo já foram tratadas"
                )}
              </h1>

              {d.proxima ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-suave">
                  <span>
                    Comece pela glosa de {formatarReais(d.proxima.valorGlosado)} da{" "}
                    {rotuloOperadora(d.proxima.operadoraId)}, que {prazo(d.proxima.diasRestantes)}.
                  </span>
                  <button
                    type="button"
                    onClick={() => d.proxima && setAberto(d.proxima)}
                    className="rounded-md bg-tinta px-4 py-2 text-sm font-semibold text-white hover:bg-tinta/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-offset-2"
                  >
                    Recorrer agora
                  </button>
                </p>
              ) : null}

              <div
                role="img"
                aria-label={`Recuperado ${reais(d.recuperado)}, em jogo ${reais(d.emJogo)}, perdido ${reais(d.perdido)}`}
                className="mt-8 flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-linha"
              >
                <div
                  className="bg-ganho transition-[width] duration-700 ease-out"
                  style={{ width: `${partes.recuperado}%` }}
                />
                <div
                  className="bg-tinta transition-[width] duration-700 ease-out"
                  style={{ width: `${partes.emJogo}%` }}
                />
                <div
                  className="bg-perda transition-[width] duration-700 ease-out"
                  style={{ width: `${partes.perdido}%` }}
                />
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="flex items-center gap-2 text-sm text-suave">
                    <span className="h-2.5 w-2.5 rounded-full bg-ganho" aria-hidden="true" />
                    Recuperado
                  </dt>
                  <dd className="mt-0.5 text-2xl font-semibold text-ganho">
                    <Valor centavos={d.recuperado} />
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-suave">
                    <span className="h-2.5 w-2.5 rounded-full bg-tinta" aria-hidden="true" />
                    Ainda em jogo
                  </dt>
                  <dd className="mt-0.5 text-2xl font-semibold">
                    <Valor centavos={d.emJogo} />
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-suave">
                    <span className="h-2.5 w-2.5 rounded-full bg-perda" aria-hidden="true" />
                    Perdido
                  </dt>
                  <dd className="mt-0.5 text-2xl font-semibold text-perda">
                    <Valor centavos={d.perdido} />
                  </dd>
                  {d.expirados.itens > 0 ? (
                    <dd className="text-xs text-suave">
                      {d.expirados.itens} glosas passaram do prazo
                    </dd>
                  ) : null}
                </div>
              </dl>

              <p className="mt-6 text-sm text-suave">
                {d.recuperado > 0
                  ? `Taxa de êxito cobrada: ${formatarReais(d.taxa)}, só sobre o que as operadoras pagaram. Ficam para a clínica ${formatarReais(d.fica)}.`
                  : "A taxa de êxito só é cobrada sobre o que a operadora pagar. Sem recuperação, sem taxa."}
              </p>
            </section>

            <section className="mt-14" aria-labelledby="titulo-fila">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 id="titulo-fila" className="text-xl font-semibold">
                  Glosas para recorrer
                </h2>
                {operadoras.length > 1 ? (
                  <div className="flex gap-1 text-sm">
                    {[
                      ["", "Todas", fila?.ativa.length ?? 0] as const,
                      ...operadoras.map(([id, n]) => [id, rotuloOperadora(id), n] as const),
                    ].map(([id, nome, n]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={(operadoraId ?? "") === id}
                        onClick={() => {
                          setOperadoraId(id || null);
                          setVisiveis(6);
                        }}
                        className={`rounded-md px-3 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta ${
                          (operadoraId ?? "") === id
                            ? "bg-tinta font-medium text-white"
                            : "text-suave hover:bg-white hover:text-tinta"
                        }`}
                      >
                        {nome} ({n})
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-suave">
                Na ordem em que vale a pena recorrer: valor, chance de recuperar e prazo.
              </p>

              {lista.length === 0 ? (
                <p className="mt-6 rounded-md bg-white p-6 text-sm text-suave">
                  Nenhuma glosa na fila. Envie um lote para começar.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-linha rounded-lg bg-white px-5 shadow-sm">
                  {lista.slice(0, visiveis).map((i) => (
                    <Linha key={i.itemId} item={i} onAbrir={setAberto} />
                  ))}
                </ul>
              )}
              {lista.length > visiveis ? (
                <button
                  type="button"
                  onClick={() => setVisiveis((v) => v + 8)}
                  className="mt-3 rounded-md px-3 py-2 text-sm font-medium text-tinta hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-tinta"
                >
                  Mostrar mais ({lista.length - visiveis} restantes)
                </button>
              ) : null}
            </section>

            {pagamentos.length > 0 ? (
              <section className="mt-14" aria-labelledby="titulo-resultados">
                <h2 id="titulo-resultados" className="text-xl font-semibold">
                  Respostas das operadoras
                </h2>
                <ul className="mt-2 divide-y divide-linha rounded-lg bg-white px-5 shadow-sm">
                  {[...pagamentos].reverse().map((p) => (
                    <li
                      key={p.recursoId}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm"
                    >
                      <span>
                        {p.operadoraId ? rotuloOperadora(p.operadoraId) : "Operadora"}
                        <span className="text-suave">
                          {" "}
                          {valoresIniciais.current.has(p.itemId ?? "")
                            ? `, glosa de ${formatarReais(valoresIniciais.current.get(p.itemId ?? "") ?? 0)}`
                            : ""}
                        </span>
                      </span>
                      <span
                        className={`tabular-nums ${p.valorPago > 0 ? "font-medium text-ganho" : "text-perda"}`}
                      >
                        {p.valorPago > 0
                          ? `pagou ${formatarReais(p.valorPago)}, taxa ${formatarReais(p.taxaRegistrada)}`
                          : "negou, sem taxa"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : erro ? null : (
          <output className="mt-12 block text-sm text-suave">Carregando as glosas…</output>
        )}
      </div>

      <Gaveta
        item={aberto}
        cliente={cliente}
        onFechar={() => setAberto(null)}
        onRespondido={() => void carregar()}
      />
    </div>
  );
}
