import { useEffect, useRef, useState } from "react";
import type { Cliente, ExemploLote, ItemDemonstrativo, ResultadoLote } from "./api";
import { type ModeloResultadoLote, mensagemDeErro, modeloResultadoLote } from "./modelos";
import { lerDemonstrativo } from "./demonstrativo";

type Arquivo<T> = { nome: string; conteudo: T };

function ListaErrosXsd({ erros }: { erros: ModeloResultadoLote["errosXsd"] }) {
  return (
    <ul className="mt-3 space-y-3">
      {erros.map((e, i) => (
        <li key={`${e.rotuloLinha}-${i}`} className="rounded border border-red-200 bg-white p-3">
          <p className="text-sm font-medium text-red-800">
            {e.rotuloLinha}
            {e.elemento ? (
              <>
                {" · elemento "}
                <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono">{e.elemento}</code>
              </>
            ) : null}
          </p>
          <p className="mt-1 break-words font-mono text-xs text-slate-600">{e.mensagem}</p>
        </li>
      ))}
    </ul>
  );
}

function Resultado({ modelo }: { modelo: ModeloResultadoLote }) {
  if (modelo.estado === "aceito") {
    const r = modelo.resumo;
    return (
      <section role="alert" className="rounded-lg border border-emerald-300 bg-emerald-50 p-4">
        <h2 className="font-semibold text-emerald-900">Lote aceito</h2>
        <p className="mt-1 text-sm text-emerald-900">
          Passou na validação do XSD e nas regras de contrato.
        </p>
        {r ? (
          <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-emerald-800">Itens conciliados</dt>
              <dd className="text-xl font-semibold">{r.itens}</dd>
            </div>
            <div>
              <dt className="text-emerald-800">Glosas na fila</dt>
              <dd className="text-xl font-semibold">{r.glosas}</dd>
            </div>
            <div>
              <dt className="text-emerald-800">Linhas do demonstrativo sem correspondência</dt>
              <dd className="text-xl font-semibold">{r.linhasSemCorrespondencia}</dd>
            </div>
          </dl>
        ) : null}
      </section>
    );
  }

  if (modelo.estado === "rejeitado_contrato") {
    return (
      <section role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4">
        <h2 className="font-semibold text-amber-900">Regras de contrato violadas</h2>
        <p className="mt-1 text-sm text-amber-900">
          O XML é válido no XSD, mas não cumpre o contrato desta operadora. O lote não foi enviado.
        </p>
        <ul className="mt-3 space-y-3">
          {modelo.violacoes.map((v, i) => (
            <li
              key={`${v.regra}-${v.localizacao}-${i}`}
              className="rounded border border-amber-200 bg-white p-3"
            >
              <p className="text-sm font-medium text-amber-900">
                {v.rotulo} · <span className="font-mono">{v.localizacao}</span>
              </p>
              <p className="mt-1 text-sm text-slate-600">{v.detalhe}</p>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const ilegivel = modelo.estado === "ilegivel";
  return (
    <section role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4">
      <h2 className="font-semibold text-red-900">
        {ilegivel ? "Não foi possível ler o XML" : "Erro de schema (XSD 4.03.00 da ANS)"}
      </h2>
      <p className="mt-1 text-sm text-red-900">
        {ilegivel
          ? "O arquivo não tem a estrutura de um lote TISS. O lote não foi enviado."
          : "O XML não respeita o schema oficial. O lote não foi enviado."}
      </p>
      <ListaErrosXsd erros={modelo.errosXsd} />
    </section>
  );
}

export function Upload({ cliente }: { cliente: Cliente }) {
  const [xml, setXml] = useState<Arquivo<string> | null>(null);
  const [dem, setDem] = useState<Arquivo<ItemDemonstrativo[]> | null>(null);
  const [exemplos, setExemplos] = useState<ExemploLote[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoLote | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  // Cada ação do usuário invalida respostas/leituras antigas ainda em andamento.
  const geracao = useRef(0);
  // Trocar a chave recria os <input type=file>, limpando o nome do arquivo mostrado.
  const [versaoInputs, setVersaoInputs] = useState(0);

  useEffect(() => {
    let ativo = true;
    cliente.exemplos().then((r) => {
      if (ativo && r.ok) setExemplos(r.dados.exemplos);
    });
    return () => {
      ativo = false;
    };
  }, [cliente]);

  const limpar = () => {
    geracao.current += 1;
    setResultado(null);
    setErroEnvio(null);
  };

  async function escolherXml(arquivo: File | undefined) {
    limpar();
    if (!arquivo) return setXml(null);
    const minha = geracao.current;
    const conteudo = await arquivo.text();
    if (minha === geracao.current) setXml({ nome: arquivo.name, conteudo });
  }

  async function escolherJson(arquivo: File | undefined) {
    limpar();
    setAviso(null);
    if (!arquivo) return setDem(null);
    const minha = geracao.current;
    const texto = await arquivo.text();
    if (minha !== geracao.current) return;
    const lido = lerDemonstrativo(texto);
    if (!lido.ok) {
      setDem(null);
      return setAviso(`${arquivo.name}: ${lido.mensagem}`);
    }
    setDem({ nome: arquivo.name, conteudo: lido.itens });
  }

  function carregarExemplo(e: ExemploLote) {
    limpar();
    setAviso(null);
    setVersaoInputs((v) => v + 1);
    setXml({ nome: `${e.nome} (exemplo).xml`, conteudo: e.xml });
    setDem({ nome: `${e.nome} (exemplo).json`, conteudo: e.demonstrativo });
  }

  async function enviar() {
    if (!xml || !dem) return;
    limpar();
    const minha = geracao.current;
    setEnviando(true);
    const r = await cliente.enviarLote(xml.conteudo, dem.conteudo);
    setEnviando(false);
    if (minha !== geracao.current) return; // o usuário mudou a seleção durante o envio
    if (r.ok) setResultado(r.dados);
    else setErroEnvio(mensagemDeErro(r.erro));
  }

  const modelo = resultado ? modeloResultadoLote(resultado) : null;
  const campo =
    "block w-full text-sm text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-slate-300";

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Enviar lote para validação</h2>
        <p className="mt-1 text-sm text-slate-600">
          O sistema valida o XML contra o XSD 4.03.00 da ANS e contra as regras de contrato da
          operadora, e concilia o lote com o demonstrativo.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-800">
            Lote XML (TISS 4.03.00)
            <input
              key={`xml-${versaoInputs}`}
              type="file"
              accept=".xml,text/xml,application/xml"
              className={`${campo} mt-1`}
              onChange={(ev) => void escolherXml(ev.target.files?.[0])}
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {xml ? `Selecionado: ${xml.nome}` : "Nenhum arquivo selecionado"}
            </span>
          </label>
          <label className="block text-sm font-medium text-slate-800">
            Demonstrativo (JSON)
            <input
              key={`json-${versaoInputs}`}
              type="file"
              accept=".json,application/json"
              className={`${campo} mt-1`}
              onChange={(ev) => void escolherJson(ev.target.files?.[0])}
            />
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {dem
                ? `Selecionado: ${dem.nome} · ${dem.conteudo.length} linhas`
                : "Nenhum arquivo selecionado"}
            </span>
          </label>
        </div>

        {aviso ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {aviso}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void enviar()}
            disabled={!xml || !dem || enviando}
            className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {enviando ? "Enviando…" : "Enviar lote"}
          </button>
          {!xml || !dem ? (
            <span className="text-xs text-slate-500">Selecione o XML e o demonstrativo.</span>
          ) : null}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Carregar exemplo</h2>
        <p className="mt-1 text-sm text-slate-600">
          Lotes sintéticos para a demonstração. Escolha um e clique em “Enviar lote”.
        </p>
        {exemplos.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Exemplos indisponíveis (a API está rodando?).
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {exemplos.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => carregarExemplo(e)}
                  className="h-full w-full rounded border border-slate-200 p-3 text-left hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  <span className="block text-sm font-medium text-slate-900">{e.nome}</span>
                  <span className="mt-0.5 block text-xs text-slate-600">{e.descricao}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {erroEnvio ? (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
        >
          {erroEnvio}
        </p>
      ) : null}
      {modelo ? <Resultado modelo={modelo} /> : null}
    </div>
  );
}
