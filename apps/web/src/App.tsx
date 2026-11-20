import { useEffect, useState } from "react";
import { Fila } from "./Fila";
import { Pagamentos } from "./Pagamentos";
import { Recurso } from "./Recurso";
import { Upload } from "./Upload";
import { criarCliente } from "./api";

const cliente = criarCliente();

const SECOES = [
  { id: "upload", rotulo: "Upload", pronta: true },
  { id: "fila", rotulo: "Fila", pronta: true },
  { id: "recurso", rotulo: "Recurso", pronta: true },
  { id: "pagamentos", rotulo: "Pagamentos", pronta: true },
] as const;

export function App() {
  const [secao, setSecao] = useState<(typeof SECOES)[number]["id"]>("upload");
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [itemParaRecurso, setItemParaRecurso] = useState<string | null>(null);

  // Muda a cada reinício da demo: remonta as telas para recarregarem do zero.
  const [geracao, setGeracao] = useState(0);
  const [reiniciando, setReiniciando] = useState(false);
  const [erroReset, setErroReset] = useState<string | null>(null);

  const abrirRecurso = (itemId: string) => {
    setItemParaRecurso(itemId);
    setSecao("recurso");
  };

  async function reiniciar() {
    setReiniciando(true);
    const r = await cliente.reiniciarDemo();
    setReiniciando(false);
    if (!r.ok) {
      setErroReset("Não foi possível reiniciar a demo (a API precisa estar no modo de demo).");
      return;
    }
    setErroReset(null);
    setItemParaRecurso(null);
    setSecao("upload");
    setGeracao((g) => g + 1);
  }

  useEffect(() => {
    let ativo = true;
    cliente.saude().then((r) => {
      if (ativo) setApiOk(r.ok);
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-xl font-semibold">Recursa</h1>
            <p className="text-xs text-slate-500">
              Recuperação de recebíveis de convênio · dados sintéticos
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void reiniciar()}
              disabled={reiniciando}
              className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              {reiniciando ? "Reiniciando…" : "Reiniciar demo"}
            </button>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                apiOk === false ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"
              }`}
            >
              API: {apiOk === null ? "verificando…" : apiOk ? "ok" : "indisponível"}
            </span>
          </div>
        </div>
        {erroReset ? (
          <p role="alert" className="mx-auto max-w-4xl px-6 pb-2 text-xs text-red-800">
            {erroReset}
          </p>
        ) : null}
        <nav aria-label="Seções" className="mx-auto flex max-w-4xl gap-1 px-6">
          {SECOES.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={!s.pronta}
              aria-current={secao === s.id ? "page" : undefined}
              onClick={() => setSecao(s.id)}
              className={`border-b-2 px-3 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                secao === s.id
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:text-slate-300"
              }`}
            >
              {s.rotulo}
              {s.pronta ? null : <span className="ml-1 text-[10px] uppercase">em breve</span>}
            </button>
          ))}
        </nav>
      </header>
      <main key={geracao} className="mx-auto max-w-4xl px-6 py-8">
        {secao === "upload" ? <Upload cliente={cliente} /> : null}
        {secao === "fila" ? <Fila cliente={cliente} onGerarRecurso={abrirRecurso} /> : null}
        {secao === "pagamentos" ? <Pagamentos cliente={cliente} /> : null}
        {secao === "recurso" ? <Recurso cliente={cliente} itemInicial={itemParaRecurso} /> : null}
      </main>
    </div>
  );
}
