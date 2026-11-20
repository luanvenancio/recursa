import { useCallback, useEffect, useRef, useState } from "react";
import type { Cliente } from "./api";
import { mensagemDeErro } from "./modelos";
import {
  type LinhaFila,
  type ModeloFila,
  type NivelUrgencia,
  filtrarPorOperadora,
  modeloFila,
  resumoPorOperadora,
} from "./modelo-fila";

function FiltroOperadora({
  rotulo,
  detalhe,
  ativo,
  onClick,
}: { rotulo: string; detalhe: string; ativo: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`rounded-lg border px-3 py-1.5 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
        ativo
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
    >
      <span className="block font-medium">{rotulo}</span>
      <span className="block opacity-80">{detalhe}</span>
    </button>
  );
}

const ESTILO_URGENCIA: Record<NivelUrgencia, string> = {
  alta: "bg-red-100 text-red-800",
  media: "bg-amber-100 text-amber-800",
  baixa: "bg-slate-100 text-slate-700",
  expirado: "bg-slate-200 text-slate-600 line-through",
};

function Tabela({
  titulo,
  linhas,
  vazio,
  onGerar,
}: {
  titulo: string;
  linhas: LinhaFila[];
  vazio: string;
  /** Quando informado, cada linha ganha o botão "Gerar recurso". */
  onGerar?: (itemId: string) => void;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-5 py-3 text-base font-semibold">
        {titulo} <span className="font-normal text-slate-500">({linhas.length})</span>
      </h2>
      {linhas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">{vazio}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{titulo}, ordenada por prioridade</caption>
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-2">
                  #
                </th>
                <th scope="col" className="px-4 py-2">
                  Operadora
                </th>
                <th scope="col" className="px-4 py-2">
                  Guia
                </th>
                <th scope="col" className="px-4 py-2">
                  Motivo (ANS)
                </th>
                <th scope="col" className="px-4 py-2 text-right">
                  Valor glosado
                </th>
                <th scope="col" className="px-4 py-2 text-right">
                  Chance
                </th>
                <th scope="col" className="px-4 py-2 text-right">
                  Retorno esperado
                </th>
                <th scope="col" className="px-4 py-2">
                  Urgência
                </th>
                <th scope="col" className="px-4 py-2 text-right">
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {linhas.map((l) => (
                <tr key={l.itemId} data-item-id={l.itemId}>
                  <td className="px-4 py-2 text-slate-500">{l.posicao}</td>
                  <td className="px-4 py-2 font-medium">{l.operadora}</td>
                  <td className="px-4 py-2 font-mono text-xs">{l.guia}</td>
                  <td className="px-4 py-2 font-mono">{l.codigoGlosa}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{l.valor}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{l.chance}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{l.retorno}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${ESTILO_URGENCIA[l.urgencia.nivel]}`}
                    >
                      {l.urgencia.rotulo}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-slate-600">{l.score}</td>
                  {onGerar ? (
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onGerar(l.itemId)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                      >
                        Gerar recurso
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Fila({
  cliente,
  onGerarRecurso,
}: {
  cliente: Cliente;
  onGerarRecurso: (itemId: string) => void;
}) {
  const [modelo, setModelo] = useState<ModeloFila | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [operadoraId, setOperadoraId] = useState<string | null>(null);
  const atraso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [corte, setCorte] = useState<number | undefined>(undefined);
  const resumo = modelo ? resumoPorOperadora(modelo.ativa) : [];

  const carregar = useCallback(async () => {
    setCarregando(true);
    const r = await cliente.fila(corte);
    setCarregando(false);
    if (r.ok) {
      setErro(null);
      setModelo(modeloFila(r.dados));
    } else {
      setErro(mensagemDeErro(r.erro));
    }
  }, [cliente, corte]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-slate-600">
          Glosas ordenadas por <strong>valor glosado × chance de êxito × urgência</strong>. A chance
          combina o motivo da glosa, o histórico com a operadora e a reincidência.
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
          <section
            aria-label="Resumo da fila"
            className="rounded-lg border border-slate-200 bg-white p-5"
          >
            <p className="text-2xl font-semibold">
              {modelo.resumo.vencendo.valor}{" "}
              <span className="text-base font-normal text-slate-600">
                em {modelo.resumo.vencendo.itens} glosas vencem em até{" "}
                {modelo.resumo.vencendo.janelaDias} dias
              </span>
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Estimativa de recuperação se você recorrer ao que vale:{" "}
              <strong>{modelo.resumo.estimativa}</strong> (valor × chance, não é garantia).
            </p>
            <label className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-700">
              Só vale recorrer se o retorno esperado for de pelo menos
              <input
                type="number"
                min={0}
                step={10}
                defaultValue={modelo.resumo.corte / 100}
                onChange={(e) => {
                  const v = Math.round(Number(e.currentTarget.value) * 100);
                  if (!Number.isFinite(v) || v < 0 || v === modelo.resumo.corte) return;
                  if (atraso.current) clearTimeout(atraso.current);
                  atraso.current = setTimeout(() => setCorte(v), 500);
                }}
                className="w-24 rounded border border-slate-300 px-2 py-1 text-right tabular-nums"
              />
              reais. <span className="text-xs text-slate-500">Valor padrão é palpite nosso.</span>
            </label>
          </section>
          {resumo.length > 1 ? (
            <section aria-label="Filtrar por operadora" className="flex flex-wrap gap-2">
              <FiltroOperadora
                rotulo="Todas"
                detalhe={`${modelo.ativa.length} glosas`}
                ativo={operadoraId === null}
                onClick={() => setOperadoraId(null)}
              />
              {resumo.map((o) => (
                <FiltroOperadora
                  key={o.id}
                  rotulo={o.rotulo}
                  detalhe={`${o.itens} glosas · ${o.valor}`}
                  ativo={operadoraId === o.id}
                  onClick={() => setOperadoraId(o.id)}
                />
              ))}
            </section>
          ) : null}
          <Tabela
            titulo={`Vale recorrer · ${modelo.resumo.vale.valor} glosados`}
            linhas={filtrarPorOperadora(
              modelo.ativa.filter((l) => l.recomendacao === "vale"),
              operadoraId,
            )}
            vazio="Nenhuma glosa na fila. Envie um lote na aba Upload."
            onGerar={onGerarRecurso}
          />
          <Tabela
            titulo={`Não compensa · ${modelo.resumo.naoCompensa.valor} glosados`}
            linhas={filtrarPorOperadora(
              modelo.ativa.filter((l) => l.recomendacao === "nao_compensa"),
              operadoraId,
            )}
            vazio="Nada abaixo do corte."
            onGerar={onGerarRecurso}
          />
          {modelo.expirados.length > 0 ? (
            <Tabela
              titulo="Expirados (fora da fila ativa)"
              linhas={filtrarPorOperadora(modelo.expirados, operadoraId)}
              vazio="Nenhum expirado desta operadora."
            />
          ) : null}
        </>
      ) : carregando ? (
        <p className="text-sm text-slate-500">Carregando a fila…</p>
      ) : null}
    </div>
  );
}
