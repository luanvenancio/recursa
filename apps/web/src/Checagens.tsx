import { useEffect, useState } from "react";
import type { Checagem, Cliente } from "./api";

const ROTULOS: Record<string, string> = {
  prazo: "Prazo de recurso",
  valor: "Valor recursado",
  justificativa: "Justificativa",
  chaves: "Guia e glosa conferem",
  limite_recursos: "Limite de recursos por item",
};

/**
 * Checagens que a API aplica antes do envio (as mesmas do 422 `checagem_reprovada`).
 * `versao` muda quando o recurso muda de estado, para reler.
 */
export function Checagens({
  cliente,
  recursoId,
  versao,
}: { cliente: Cliente; recursoId: string; versao: string }) {
  const [lista, setLista] = useState<Checagem[] | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `versao` força reler a cada mudança de estado
  useEffect(() => {
    let ativo = true;
    cliente.checagens(recursoId).then((r) => {
      if (ativo) setLista(r.ok ? r.dados.checagens : null);
    });
    return () => {
      ativo = false;
    };
  }, [cliente, recursoId, versao]);

  if (!lista) return null;
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h3 className="font-semibold">Checagens antes de enviar</h3>
      <ul className="mt-3 space-y-2">
        {lista.map((c) => {
          const tamanho = c.dados?.tamanho;
          const limite = c.dados?.limite;
          return (
            <li key={c.id} className="text-sm">
              <span
                className={`mr-2 rounded px-2 py-0.5 text-xs font-medium ${
                  c.ok ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                }`}
              >
                {c.ok ? "ok" : "reprovada"}
              </span>
              <span className="font-medium">{c.rotulo ?? ROTULOS[c.id] ?? c.id}</span>
              <span className="text-slate-600"> · {c.detalhe}</span>
              {tamanho !== undefined && limite !== undefined ? (
                <span className="ml-2 tabular-nums text-xs text-slate-500">
                  {tamanho}/{limite} caracteres
                </span>
              ) : null}
              {!c.ok && c.comoCorrigir ? (
                <p className="mt-1 text-red-800">Como corrigir: {c.comoCorrigir}</p>
              ) : null}
              {c.fonte ? (
                <p className="mt-0.5 text-xs text-slate-500">
                  Regra:{" "}
                  <a
                    href={c.fonte.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-slate-800"
                  >
                    {c.fonte.documento}
                    {c.fonte.pagina ? `, p. ${c.fonte.pagina}` : ""}
                  </a>
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
