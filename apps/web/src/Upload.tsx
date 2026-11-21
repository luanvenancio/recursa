import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CircleAlert, FileCode2, FileJson2, FileUp, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Cliente, ExemploLote, ItemDemonstrativo, ResultadoLote } from "./api";
import { lerDemonstrativo } from "./demonstrativo";
import { type ModeloResultadoLote, mensagemDeErro, modeloResultadoLote } from "./modelos";

type Arquivo<T> = { nome: string; conteudo: T };

type Props = {
  cliente: Cliente;
  /** Lote aceito: quem abriu a importação recarrega a fila e mostra as glosas novas. */
  onAceito: (lote: { id: string; semCorrespondencia: number }) => Promise<void>;
};

function Rejeitado({ modelo }: { modelo: ModeloResultadoLote }) {
  const contrato = modelo.estado === "rejeitado_contrato";
  const ilegivel = modelo.estado === "ilegivel";
  const titulo = contrato
    ? "O lote não cumpre o contrato da operadora"
    : ilegivel
      ? "Não foi possível ler o XML"
      : "O XML não segue o padrão TISS 4.03.00";
  const texto = contrato
    ? "O XML é válido, mas a operadora glosaria o lote. Corrija antes de faturar."
    : ilegivel
      ? "O arquivo não tem a estrutura de um lote TISS."
      : "A operadora recusaria este arquivo. Corrija os pontos abaixo no sistema de faturamento.";
  const n = contrato ? modelo.violacoes.length : modelo.errosXsd.length;
  return (
    <section role="alert" className="border-t pt-4">
      <div className="flex items-start gap-3">
        <CircleAlert
          className={`mt-0.5 size-4 shrink-0 ${contrato ? "text-warning-foreground" : "text-destructive"}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {titulo}
            {n > 0 ? (
              <Badge variant={contrato ? "warning-light" : "destructive-light"} radius="full">
                {n} {n === 1 ? "problema" : "problemas"}
              </Badge>
            ) : null}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{texto} Nada foi enviado.</p>
        </div>
      </div>
      {n > 0 ? (
        <ul className="mt-3 divide-y rounded-md border">
          {contrato
            ? modelo.violacoes.map((v, i) => (
                <li key={`${v.regra}-${v.localizacao}-${i}`} className="p-3">
                  <p className="text-[13px] font-medium">
                    {v.rotulo}{" "}
                    <span className="font-normal text-muted-foreground">· {v.localizacao}</span>
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">{v.detalhe}</p>
                </li>
              ))
            : modelo.errosXsd.map((e, i) => (
                <li key={`${e.rotuloLinha}-${i}`} className="p-3">
                  <p className="text-[13px] font-medium">
                    {e.elemento ? (
                      <>
                        Campo{" "}
                        <code className="rounded bg-muted px-1 font-mono text-xs">
                          {e.elemento}
                        </code>
                      </>
                    ) : (
                      "Estrutura do arquivo"
                    )}{" "}
                    <span className="font-normal text-muted-foreground">· {e.rotuloLinha}</span>
                  </p>
                  <p className="mt-0.5 break-words font-mono text-xs text-muted-foreground">
                    {e.mensagem}
                  </p>
                </li>
              ))}
        </ul>
      ) : null}
    </section>
  );
}

function Escolhido({
  icone,
  rotulo,
  arquivo,
  detalhe,
  onRemover,
}: {
  icone: ReactNode;
  rotulo: string;
  arquivo: { nome: string } | null;
  detalhe?: string | undefined;
  onRemover: () => void;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-md border bg-background px-3 py-2">
      {icone}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{rotulo}</p>
        <p className={`truncate text-[13px] ${arquivo ? "font-medium" : "text-muted-foreground"}`}>
          {arquivo ? arquivo.nome : "falta"}
          {arquivo && detalhe ? (
            <span className="font-normal text-muted-foreground"> · {detalhe}</span>
          ) : null}
        </p>
      </div>
      {arquivo ? (
        <Button variant="ghost" size="icon-xs" onClick={onRemover} aria-label={`Remover ${rotulo}`}>
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

export function Upload({ cliente, onAceito }: Props) {
  const [xml, setXml] = useState<Arquivo<string> | null>(null);
  const [dem, setDem] = useState<Arquivo<ItemDemonstrativo[]> | null>(null);
  const [exemplos, setExemplos] = useState<ExemploLote[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoLote | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  // Cada ação do usuário invalida respostas/leituras antigas ainda em andamento.
  const geracao = useRef(0);
  const input = useRef<HTMLInputElement>(null);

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

  /** Aceita um ou dois arquivos de uma vez e reconhece cada um pela extensão. */
  async function receber(arquivos: FileList | null) {
    if (!arquivos || arquivos.length === 0) return;
    limpar();
    setAviso(null);
    const minha = geracao.current;
    const avisos: string[] = [];
    for (const a of Array.from(arquivos)) {
      const nome = a.name.toLowerCase();
      const texto = await a.text();
      if (minha !== geracao.current) return;
      if (nome.endsWith(".xml")) setXml({ nome: a.name, conteudo: texto });
      else if (nome.endsWith(".json")) {
        const lido = lerDemonstrativo(texto);
        if (lido.ok) setDem({ nome: a.name, conteudo: lido.itens });
        else avisos.push(`${a.name}: ${lido.mensagem}`);
      } else avisos.push(`${a.name}: use o lote em .xml e o demonstrativo em .json.`);
    }
    if (avisos.length) setAviso(avisos.join(" "));
  }

  function carregarExemplo(e: ExemploLote) {
    limpar();
    setAviso(null);
    setXml({ nome: `${e.nome}.xml`, conteudo: e.xml });
    setDem({ nome: `${e.nome}.json`, conteudo: e.demonstrativo });
  }

  async function enviar() {
    if (!xml || !dem) return;
    limpar();
    const minha = geracao.current;
    setEnviando(true);
    const r = await cliente.enviarLote(xml.conteudo, dem.conteudo);
    setEnviando(false);
    if (minha !== geracao.current) return; // o usuário mudou a seleção durante o envio
    if (!r.ok) return setErroEnvio(mensagemDeErro(r.erro));
    if (r.dados.aceito && r.dados.lote)
      return onAceito({
        id: r.dados.lote.id,
        semCorrespondencia: r.dados.conciliacao?.demonstrativoSemCorrespondencia.length ?? 0,
      });
    setResultado(r.dados);
  }

  const modelo = resultado ? modeloResultadoLote(resultado) : null;

  return (
    <div className="space-y-5">
      <section>
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            void receber(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-8 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
            arrastando ? "border-foreground/40 bg-muted" : "hover:bg-muted/50"
          }`}
        >
          <FileUp className="size-5 text-muted-foreground" aria-hidden="true" />
          <span className="text-[13px] font-medium">
            Arraste os dois arquivos aqui ou clique para escolher
          </span>
          <span className="text-xs text-muted-foreground">
            .xml do lote e .json do demonstrativo
          </span>
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept=".xml,.json,text/xml,application/xml,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(ev) => {
            void receber(ev.target.files);
            ev.target.value = "";
          }}
        />

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Escolhido
            icone={
              <FileCode2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            }
            rotulo="Lote TISS 4.03.00"
            arquivo={xml}
            onRemover={() => {
              limpar();
              setXml(null);
            }}
          />
          <Escolhido
            icone={
              <FileJson2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            }
            rotulo="Demonstrativo"
            arquivo={dem}
            detalhe={dem ? `${dem.conteudo.length} linhas` : undefined}
            onRemover={() => {
              limpar();
              setDem(null);
            }}
          />
        </div>

        {aviso ? (
          <p role="alert" className="mt-3 text-[13px] text-destructive">
            {aviso}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {exemplos.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Exemplos sintéticos:</span>
              {exemplos.map((e) => (
                <Button
                  key={e.id}
                  variant="outline"
                  size="xs"
                  title={e.descricao}
                  onClick={() => carregarExemplo(e)}
                >
                  {e.nome}
                </Button>
              ))}
            </div>
          ) : (
            <span />
          )}
          <Button onClick={() => void enviar()} disabled={!xml || !dem || enviando}>
            {enviando ? <Spinner /> : null}
            {enviando ? "Conferindo…" : "Conferir e conciliar"}
          </Button>
        </div>
      </section>

      {erroEnvio ? (
        <p role="alert" className="text-[13px] text-destructive">
          {erroEnvio}
        </p>
      ) : null}
      {modelo && modelo.estado !== "aceito" ? <Rejeitado modelo={modelo} /> : null}
    </div>
  );
}
