import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  Download,
  RotateCcw,
  TriangleAlert,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import type { Cliente, ExemploLote } from "./api";
import {
  type EstadoImportar,
  type Rejeicao,
  agruparPorGuia,
  cruzar,
  inicial,
  podeEnviar,
  relatorio,
  situacao,
  transicao,
} from "./importar";
import { reais } from "./lab/versoes/comuns";
import { rotuloOperadora } from "./modelo-fila";

type Props = {
  cliente: Cliente;
  /** Lote aceito: quem abriu o painel recarrega a fila e mostra as glosas novas. */
  onAceito: (lote: { id: string; semCorrespondencia: number }) => void | Promise<void>;
  /** Lote que já tinha sido importado: leva às glosas dele na fila. */
  onVerLote: (loteId: string) => void;
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const competencia = (c: string | null) => {
  if (!c) return null;
  const [ano, mes] = c.split("-");
  return `${MESES[Number(mes) - 1] ?? mes}/${ano}`;
};
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const guiaCurta = (g: string) => g.split("-").at(-1) ?? g;

/** Selo do formato do arquivo, no lugar de um ícone genérico. */
function Formato({ children, apagado }: { children: string; apagado?: boolean }) {
  return (
    <span
      className={cn(
        "flex h-8 w-10 shrink-0 items-center justify-center rounded border font-mono text-[10px] font-semibold tracking-wide",
        apagado ? "border-dashed text-muted-foreground" : "bg-muted text-foreground",
      )}
    >
      {children}
    </span>
  );
}

function LinhaArquivo({
  formato,
  rotulo,
  nome,
  detalhe,
  erro,
  onRemover,
}: {
  formato: string;
  rotulo: string;
  nome: string | null;
  detalhe: ReactNode;
  erro?: string | null;
  onRemover?: (() => void) | undefined;
}) {
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <Formato apagado={!nome}>{formato}</Formato>
      <div className="min-w-0 flex-1">
        <p className="truncate text-corpo font-medium">
          {nome ?? <span className="font-normal text-muted-foreground">{rotulo}</span>}
        </p>
        <p
          className={cn(
            "text-xs text-pretty",
            erro ? "text-destructive" : "tabular-nums text-muted-foreground",
          )}
        >
          {erro ?? detalhe}
        </p>
      </div>
      {nome && !erro ? (
        <Check className="size-4 shrink-0 text-success-foreground" aria-label="Lido" />
      ) : null}
      {onRemover ? (
        <Button variant="ghost" size="icon-xs" onClick={onRemover} aria-label={`Remover ${rotulo}`}>
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </li>
  );
}

function Etapas({ etapas }: { etapas: Rejeicao["etapas"] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {etapas.map((e, i) => (
        <li key={e.nome} className="flex items-center gap-1.5">
          {i > 0 ? <span aria-hidden="true">›</span> : null}
          {e.ok === true ? (
            <Check className="size-3.5 text-success-foreground" aria-hidden="true" />
          ) : e.ok === false ? (
            <X className="size-3.5 text-destructive" aria-hidden="true" />
          ) : (
            <span className="size-3 rounded-full border border-dashed" aria-hidden="true" />
          )}
          <span className={e.ok === false ? "font-medium text-foreground" : ""}>
            {e.nome}
            <span className="sr-only">
              {e.ok === true ? ": passou" : e.ok === false ? ": falhou" : ": não chegou a conferir"}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Rejeitado({ rejeicao, arquivo }: { rejeicao: Rejeicao; arquivo: string }) {
  const [copiado, setCopiado] = useState(false);
  const titulo = {
    xsd: "O XML não segue o padrão TISS 4.03.00",
    contrato: "O lote não cumpre o contrato da operadora",
    ilegivel: "Não foi possível ler o XML",
  }[rejeicao.motivo];
  const consequencia = {
    xsd: "A operadora recusaria o arquivo.",
    contrato: "A operadora glosaria essas guias.",
    ilegivel: "O arquivo não tem a estrutura de um lote TISS.",
  }[rejeicao.motivo];
  const texto = relatorio(arquivo, rejeicao);

  async function copiar() {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  }
  function baixar() {
    const url = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${arquivo.replace(/\.xml$/i, "")}-problemas.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-labelledby="titulo-rejeicao" className="space-y-3">
      <Etapas etapas={rejeicao.etapas} />
      <div role="alert">
        <h3 id="titulo-rejeicao" className="flex items-center gap-2 text-corpo font-semibold">
          <CircleAlert
            className={cn(
              "size-4 shrink-0",
              rejeicao.motivo === "contrato" ? "text-warning-foreground" : "text-destructive",
            )}
            aria-hidden="true"
          />
          {titulo}
        </h3>
        <p className="mt-0.5 text-corpo text-muted-foreground">
          {consequencia} Nada foi importado. Corrija no sistema de faturamento e envie de novo.
        </p>
      </div>

      <ul className="divide-y rounded-md border">
        {agruparPorGuia(rejeicao.problemas).map((g) => (
          <li key={g.guia ?? "lote"} className="px-3 py-2.5">
            <p className="text-xs font-medium text-muted-foreground">
              {g.guia ? `Guia ${guiaCurta(g.guia)}` : "Lote inteiro"}
            </p>
            <ul className="mt-1 space-y-1.5">
              {g.itens.map((p, i) => (
                <li key={`${p.texto}-${i}`}>
                  <p className="text-corpo">{p.texto}</p>
                  <details className="group mt-0.5">
                    <summary className="w-fit cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                      Detalhe técnico
                    </summary>
                    <p className="mt-1 break-words rounded bg-muted px-2 py-1.5 font-mono text-[11px] text-muted-foreground">
                      {p.tecnico}
                    </p>
                  </details>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void copiar()}>
          {copiado ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
          {copiado ? "Copiado" : "Copiar problemas"}
        </Button>
        <Button variant="outline" size="sm" onClick={baixar}>
          <Download data-icon="inline-start" />
          Baixar relatório
        </Button>
      </div>
    </section>
  );
}

function Aviso({
  icone,
  titulo,
  children,
  acao,
}: { icone: ReactNode; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <section role="alert" className="space-y-2.5 rounded-md border p-3">
      <h3 className="flex items-center gap-2 text-corpo font-semibold">
        {icone}
        {titulo}
      </h3>
      {children ? <div className="text-corpo text-muted-foreground">{children}</div> : null}
      {acao}
    </section>
  );
}

/**
 * "Importar lote": o conteúdo do painel lateral da fila. A lógica (leitura local dos
 * arquivos, estados, tradução dos erros) mora em importar.ts; aqui só se desenha.
 */
export function Upload({ cliente, onAceito, onVerLote }: Props) {
  const [estado, despachar] = useReducer(transicao, inicial);
  const [exemplos, setExemplos] = useState<ExemploLote[]>([]);
  const [operadoras, setOperadoras] = useState<Map<string, string>>(new Map());
  const [arrastando, setArrastando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const atual = useRef<EstadoImportar>(estado);
  atual.current = estado;

  useEffect(() => {
    let ativo = true;
    void cliente.exemplos().then((r) => {
      if (ativo && r.ok) setExemplos(r.dados.exemplos);
    });
    void cliente.operadoras().then((r) => {
      if (ativo && r.ok)
        setOperadoras(
          new Map(r.dados.operadoras.map((o) => [o.registroANS, rotuloOperadora(o.id)])),
        );
    });
    return () => {
      ativo = false;
    };
  }, [cliente]);

  const { fase } = estado;
  // Aceito sem ressalvas: quem abriu o painel fecha e mostra as glosas na fila.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só reage à mudança de fase
  useEffect(() => {
    if (fase.tipo === "aceito") void onAceito({ id: fase.loteId, semCorrespondencia: 0 });
  }, [fase]);

  async function receber(arquivos: FileList | null) {
    for (const a of Array.from(arquivos ?? [])) {
      const nome = a.name.toLowerCase();
      const texto = await a.text();
      if (nome.endsWith(".xml")) despachar({ tipo: "xml", nome: a.name, texto });
      else if (nome.endsWith(".json")) despachar({ tipo: "dem", nome: a.name, texto });
      else
        despachar({
          tipo: "invalido",
          nome: a.name,
          mensagem: "use o lote em .xml e o demonstrativo em .json.",
        });
    }
  }

  async function enviar() {
    const e = atual.current;
    if (!podeEnviar(e) || !e.xml || !e.dem) return;
    despachar({ tipo: "enviar" });
    const versao = e.versao;
    const r = await cliente.enviarLote(e.xml.texto, e.dem.dados.itens);
    if (r.ok) despachar({ tipo: "resposta", versao, resultado: r.dados });
    else despachar({ tipo: "erro", versao, erro: r.erro });
  }

  const sit = situacao(estado);
  const { xml, dem, invalido } = estado;
  const cruz = xml && dem ? cruzar(xml.dados, dem.dados) : null;
  const conferindo = fase.tipo === "conferindo";
  const operadora = xml?.dados.registroANS
    ? (operadoras.get(xml.dados.registroANS) ?? `Registro ANS ${xml.dados.registroANS}`)
    : null;
  const vazio = sit === "vazio";
  const invalidoXml = invalido && /\.xml$/i.test(invalido.nome);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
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
          className={cn(
            "flex w-full items-center gap-3 rounded-md border border-dashed px-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            vazio ? "py-5" : "py-2",
            arrastando ? "border-foreground/40 bg-muted" : "hover:bg-muted/50",
          )}
        >
          <UploadIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="text-corpo">
            {vazio ? "Solte os dois arquivos aqui ou " : "Solte outro arquivo para trocar ou "}
            <span className="font-medium underline underline-offset-2">escolha no computador</span>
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

        <div className="space-y-2">
          <ul className="divide-y rounded-md border" aria-label="Arquivos do lote">
            <LinhaArquivo
              formato="XML"
              rotulo="Lote faturado (TISS 4.03.00)"
              nome={xml?.nome ?? (invalidoXml ? invalido.nome : null)}
              erro={invalidoXml ? invalido.mensagem : null}
              detalhe={
                xml
                  ? [
                      operadora,
                      competencia(xml.dados.competencia),
                      plural(xml.dados.guias.length, "guia", "guias"),
                      `${reais(xml.dados.valorFaturado)} faturados`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "falta"
              }
              onRemover={xml ? () => despachar({ tipo: "remover", qual: "xml" }) : undefined}
            />
            <LinhaArquivo
              formato="JSON"
              rotulo="Demonstrativo de pagamento"
              nome={dem?.nome ?? (invalido && !invalidoXml ? invalido.nome : null)}
              erro={invalido && !invalidoXml ? invalido.mensagem : null}
              detalhe={
                dem
                  ? [
                      plural(dem.dados.linhas, "linha", "linhas"),
                      `${reais(dem.dados.valorPago)} pagos`,
                      `${dem.dados.comGlosa} com glosa`,
                    ].join(" · ")
                  : "falta"
              }
              onRemover={dem ? () => despachar({ tipo: "remover", qual: "dem" }) : undefined}
            />
          </ul>

          {cruz ? (
            <p
              className={cn(
                "flex items-start gap-1.5 text-xs",
                sit === "nao_combinam" ? "text-warning-foreground" : "text-muted-foreground",
              )}
            >
              {sit === "nao_combinam" ? (
                <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Check
                  className="mt-px size-3.5 shrink-0 text-success-foreground"
                  aria-hidden="true"
                />
              )}
              {sit === "nao_combinam"
                ? "Nenhuma guia do lote aparece no demonstrativo: ele parece ser de outro lote."
                : `${cruz.noDemonstrativo} de ${plural(cruz.guiasLote, "guia", "guias")} do lote aparecem no demonstrativo${cruz.estranhas ? `; ${plural(cruz.estranhas, "guia", "guias")} do demonstrativo não estão no lote` : ""}.`}
            </p>
          ) : null}
        </div>

        {conferindo ? (
          <output className="flex items-center gap-2 text-corpo text-muted-foreground">
            <Spinner /> Conferindo o padrão TISS, o contrato e o demonstrativo…
          </output>
        ) : null}

        {fase.tipo === "rejeitado" && xml ? (
          <Rejeitado rejeicao={fase.rejeicao} arquivo={xml.nome} />
        ) : null}

        {fase.tipo === "duplicado" ? (
          <Aviso
            icone={<CircleAlert className="size-4 text-muted-foreground" aria-hidden="true" />}
            titulo="Este lote já foi importado"
            acao={
              <Button size="sm" variant="outline" onClick={() => onVerLote(fase.loteId)}>
                Ver as glosas desse lote
                <ArrowRight data-icon="inline-end" />
              </Button>
            }
          >
            O lote {fase.loteId} já está na Recursa. Importar de novo duplicaria as glosas.
          </Aviso>
        ) : null}

        {fase.tipo === "falha" ? (
          <Aviso
            icone={<CircleAlert className="size-4 text-destructive" aria-hidden="true" />}
            titulo="Não deu para conferir agora"
            acao={
              <Button size="sm" variant="outline" onClick={() => void enviar()}>
                <RotateCcw data-icon="inline-start" />
                Tentar de novo
              </Button>
            }
          >
            {fase.mensagem} Os arquivos continuam escolhidos.
          </Aviso>
        ) : null}

        {fase.tipo === "ressalvas" ? (
          <Aviso
            icone={<TriangleAlert className="size-4 text-warning-foreground" aria-hidden="true" />}
            titulo="Lote importado, com uma ressalva"
            acao={
              <Button
                size="sm"
                onClick={() =>
                  void onAceito({ id: fase.loteId, semCorrespondencia: fase.semCorrespondencia })
                }
              >
                Ver as glosas na fila
                <ArrowRight data-icon="inline-end" />
              </Button>
            }
          >
            {plural(fase.semCorrespondencia, "linha", "linhas")} do demonstrativo não{" "}
            {fase.semCorrespondencia === 1 ? "bate" : "batem"} com nenhuma guia do lote. Pode ser
            pagamento de outro lote: vale conferir com a operadora.
          </Aviso>
        ) : null}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t px-5 py-3">
        {exemplos.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="text-muted-foreground">
                Usar exemplo
                <ChevronDown data-icon="inline-end" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              {exemplos.map((e) => (
                <DropdownMenuItem
                  key={e.id}
                  className="flex-col items-start gap-0"
                  onSelect={() =>
                    despachar({
                      tipo: "exemplo",
                      nome: e.nome,
                      xml: e.xml,
                      demonstrativo: e.demonstrativo,
                    })
                  }
                >
                  <span className="text-corpo font-medium">{e.nome}</span>
                  <span className="text-xs text-muted-foreground">{e.descricao}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span />
        )}
        {fase.tipo === "ressalvas" || fase.tipo === "duplicado" ? null : (
          <Button onClick={() => void enviar()} disabled={!podeEnviar(estado)}>
            {conferindo ? <Spinner /> : null}
            {conferindo
              ? "Conferindo…"
              : sit === "nao_combinam"
                ? "Importar assim mesmo"
                : "Conferir e importar"}
          </Button>
        )}
      </footer>
    </div>
  );
}
