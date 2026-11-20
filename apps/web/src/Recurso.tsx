import { useCallback, useEffect, useState } from "react";
import type { Cliente, ErroApi, Recurso as RecursoDto, RegistroPagamento } from "./api";
import { Checagens } from "./Checagens";
import { abrirOuGerar } from "./abrir-recurso";
import { descreverTaxa } from "./modelo-pagamentos";
import { type ModeloRecurso, modeloRecurso } from "./modelo-recurso";
import { mensagemDeErro } from "./modelos";

const ESTILO_STATUS: Record<RecursoDto["status"], string> = {
  rascunho: "bg-slate-100 text-slate-700",
  aprovado: "bg-sky-100 text-sky-800",
  enviado: "bg-sky-100 text-sky-800",
  respondido: "bg-emerald-100 text-emerald-800",
};

const botaoPrimario =
  "rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300";
const botaoSecundario =
  "rounded border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-white";

function Detalhe({
  cliente,
  recurso,
  modelo,
  registro,
  ocupado,
  onAprovar,
  onEnviar,
}: {
  cliente: Cliente;
  recurso: RecursoDto;
  modelo: ModeloRecurso;
  registro: RegistroPagamento | undefined;
  ocupado: boolean;
  onAprovar: () => void;
  onEnviar: () => void;
}) {
  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Recurso do item {recurso.itemId}</h2>
            <span
              className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTILO_STATUS[recurso.status]}`}
            >
              {modelo.status.rotulo}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={botaoPrimario}
              disabled={!modelo.podeAprovar || ocupado}
              onClick={onAprovar}
            >
              Aprovar recurso
            </button>
            <button
              type="button"
              className={botaoSecundario}
              disabled={!modelo.podeEnviar || ocupado}
              aria-describedby="motivo-envio"
              onClick={onEnviar}
            >
              Enviar à operadora (simulado)
            </button>
          </div>
        </div>
        <p id="motivo-envio" className="mt-3 text-xs text-slate-500">
          {modelo.motivoEnvioBloqueado ??
            (modelo.podeEnviar
              ? "Aprovado. O envio é simulado: nenhuma operadora real é contatada."
              : "Este recurso já foi enviado.")}
        </p>
        {modelo.resposta ? (
          <output
            className={`mt-4 block rounded border p-3 text-sm ${
              modelo.resposta.resultado === "pago"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-slate-300 bg-slate-50 text-slate-800"
            }`}
          >
            <p className="font-medium">
              {modelo.resposta.resultado === "pago"
                ? `A operadora (simulada) pagou ${modelo.resposta.valor}.`
                : "A operadora (simulada) negou o recurso."}
            </p>
            {registro ? <p className="mt-1">{descreverTaxa(registro)}</p> : null}
          </output>
        ) : null}
      </section>

      <Checagens cliente={cliente} recursoId={recurso.id} versao={recurso.status} />

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="font-semibold">Fatos citados</h3>
        <p className="mt-1 text-sm text-slate-600">
          Tudo que o texto afirma vem destes fatos, montados pelo sistema. O redator só escreve.
        </p>
        {modelo.fatos.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Este recurso não guardou os fatos.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {modelo.fatos.map((f) => (
              <li key={f.id} className="flex flex-wrap items-baseline gap-2 text-sm">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    f.rotuloTipo === "Regra violada"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {f.rotuloTipo}
                </span>
                <span>{f.descricao}</span>
                <code className="font-mono text-xs text-slate-400">{f.id}</code>
                {f.fonte ? (
                  <a
                    href={f.fonte.url}
                    target="_blank"
                    rel="noreferrer"
                    title={f.fonte.trecho}
                    className="text-xs underline hover:text-slate-800"
                  >
                    {f.fonte.documento}
                    {f.fonte.pagina ? `, p. ${f.fonte.pagina}` : ""}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="font-semibold">Carta gerada</h3>
        <div className="mt-3 space-y-2 rounded border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed">
          {modelo.paragrafos.map((p, i) => (
            <p key={`${i}-${p.slice(0, 20)}`}>{p}</p>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h3 className="font-semibold">Cada afirmação e sua fonte</h3>
        <ul className="mt-3 space-y-3">
          {modelo.afirmacoes.map((a, i) => (
            <li
              key={`${i}-${a.texto.slice(0, 20)}`}
              className="rounded border border-slate-200 p-3"
            >
              <p className="text-sm">{a.texto}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {a.fontes.map((f) => (
                  <li
                    key={f.id}
                    className={`rounded px-2 py-0.5 text-xs ${
                      f.semFato ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {f.semFato
                      ? `fonte sem fato correspondente: ${f.id}`
                      : `${f.rotuloTipo}: ${f.descricao}`}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">
            XML do recurso
          </summary>
          <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">
            {recurso.xml}
          </pre>
        </details>
      </section>
    </div>
  );
}

export function Recurso({
  cliente,
  itemInicial,
}: { cliente: Cliente; itemInicial: string | null }) {
  const [recursos, setRecursos] = useState<RecursoDto[]>([]);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [registros, setRegistros] = useState<Record<string, RegistroPagamento>>({});
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const falha = useCallback((e: ErroApi) => setErro(mensagemDeErro(e)), []);

  const trocar = useCallback((novo: RecursoDto) => {
    setRecursos((atual) =>
      atual.some((r) => r.id === novo.id)
        ? atual.map((r) => (r.id === novo.id ? novo : r))
        : [...atual, novo],
    );
  }, []);

  useEffect(() => {
    // Carrega a lista e, se veio um item da fila, abre (ou gera) o recurso dele.
    // `ativo` descarta respostas de execuções canceladas (ex.: modo estrito do React).
    let ativo = true;
    setCarregando(true);
    abrirOuGerar(cliente, itemInicial).then((r) => {
      if (!ativo) return;
      setCarregando(false);
      if (!r.ok) return falha(r.erro);
      setErro(null);
      setRecursos(r.recursos);
      if (r.selecionado) setSelecionado(r.selecionado);
    });
    return () => {
      ativo = false;
    };
  }, [cliente, itemInicial, falha]);

  async function aprovar(r: RecursoDto) {
    setOcupado(true);
    const res = await cliente.aprovarRecurso(r.id);
    setOcupado(false);
    if (res.ok) {
      setErro(null);
      trocar(res.dados);
    } else falha(res.erro);
  }

  async function enviar(r: RecursoDto) {
    setOcupado(true);
    const res = await cliente.enviarRecurso(r.id);
    setOcupado(false);
    if (res.ok) {
      setErro(null);
      trocar(res.dados.recurso);
      setRegistros((a) => ({ ...a, [r.id]: res.dados.registro }));
    } else falha(res.erro);
  }

  const atual = recursos.find((r) => r.id === selecionado) ?? null;

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm text-slate-600">
        Revise o recurso gerado. O envio só é liberado depois que você aprovar.
      </p>
      {erro ? (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          {erro}
        </p>
      ) : null}
      {carregando ? (
        <p className="text-sm text-slate-500">Gerando e carregando o recurso…</p>
      ) : null}

      {recursos.length > 0 ? (
        <section aria-label="Recursos" className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-700">Recursos ({recursos.length})</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {recursos.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={r.id === selecionado}
                  onClick={() => setSelecionado(r.id)}
                  className={`rounded border px-3 py-1.5 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    r.id === selecionado
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className="block font-mono">{r.itemId}</span>
                  <span className="block opacity-80">{modeloRecurso(r).status.rotulo}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : !carregando ? (
        <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">
          Nenhum recurso ainda. Na aba Fila, use “Gerar recurso” em uma glosa.
        </p>
      ) : null}

      {atual ? (
        <Detalhe
          cliente={cliente}
          recurso={atual}
          modelo={modeloRecurso(atual)}
          registro={registros[atual.id]}
          ocupado={ocupado}
          onAprovar={() => void aprovar(atual)}
          onEnviar={() => void enviar(atual)}
        />
      ) : null}
    </div>
  );
}
