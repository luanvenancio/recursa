import { useCallback, useEffect, useState } from "react";
import type { Cliente } from "./api";
import { type ModeloPagamentos, modeloPagamentos } from "./modelo-pagamentos";
import { mensagemDeErro } from "./modelos";

function Cartao({
  rotulo,
  valor,
  destaque,
}: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <dt className="text-xs text-slate-500">{rotulo}</dt>
      <dd
        className={`mt-1 text-xl font-semibold tabular-nums ${destaque ? "text-emerald-800" : ""}`}
      >
        {valor}
      </dd>
    </div>
  );
}

export function Pagamentos({ cliente }: { cliente: Cliente }) {
  const [modelo, setModelo] = useState<ModeloPagamentos | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const r = await cliente.pagamentos();
    setCarregando(false);
    if (r.ok) {
      setErro(null);
      setModelo(modeloPagamentos(r.dados.pagamentos));
    } else {
      setErro(mensagemDeErro(r.erro));
    }
  }, [cliente]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-slate-600">
          Resposta da operadora (simulada) a cada recurso enviado. A taxa de êxito é a do contrato
          da clínica com a operadora e incide <strong>só sobre o valor efetivamente pago</strong>.
        </p>
        <button
          type="button"
          onClick={() => void carregar()}
          disabled={carregando}
          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {carregando ? "Atualizando…" : "Atualizar"}
        </button>
      </div>

      {erro ? (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          {erro}
        </p>
      ) : null}

      {modelo ? (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Cartao rotulo="Recursos respondidos" valor={String(modelo.resumo.recursos)} />
            <Cartao
              rotulo="Pagos / negados"
              valor={`${modelo.resumo.pagos} / ${modelo.resumo.negados}`}
            />
            <Cartao rotulo="Valor recuperado" valor={modelo.resumo.valorRecuperado} destaque />
            <Cartao rotulo="Taxa de êxito cobrada" valor={modelo.resumo.taxaCobrada} />
            <Cartao rotulo="Fica para a clínica" valor={modelo.resumo.fica} />
          </dl>

          <section className="rounded-lg border border-slate-200 bg-white">
            <h2 className="border-b border-slate-200 px-5 py-3 text-base font-semibold">
              Histórico <span className="font-normal text-slate-500">({modelo.linhas.length})</span>
            </h2>
            {modelo.linhas.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">
                Nenhum recurso enviado ainda. Gere, aprove e envie um recurso na aba Recurso.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Histórico de pagamentos e taxa de êxito</caption>
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-2">
                        Item
                      </th>
                      <th scope="col" className="px-4 py-2">
                        Operadora
                      </th>
                      <th scope="col" className="px-4 py-2">
                        Resposta
                      </th>
                      <th scope="col" className="px-4 py-2 text-right">
                        Valor pago
                      </th>
                      <th scope="col" className="px-4 py-2 text-right">
                        Taxa do contrato
                      </th>
                      <th scope="col" className="px-4 py-2 text-right">
                        Taxa cobrada
                      </th>
                      <th scope="col" className="px-4 py-2">
                        Conta
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modelo.linhas.map((l) => (
                      <tr key={l.recursoId} data-recurso-id={l.recursoId}>
                        <td className="px-4 py-2 font-mono text-xs">{l.itemId ?? l.recursoId}</td>
                        <td className="px-4 py-2 font-medium">{l.operadora}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              l.resultado === "pago"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {l.resultado === "pago" ? "Pago" : "Negado"}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{l.valorPago}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{l.taxa}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{l.taxaCobrada}</td>
                        <td className="px-4 py-2 text-xs text-slate-600">
                          {l.conta}
                          {l.confere ? null : (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">
                              não confere com o contrato
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : carregando ? (
        <p className="text-sm text-slate-500">Carregando pagamentos…</p>
      ) : null}
    </div>
  );
}
