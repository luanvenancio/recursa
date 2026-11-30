import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowRight, Check, Copy, Download, RotateCcw } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  type ArquivoExemplo,
  agruparPorProblema,
  competenciaCurta,
  guiaCurta,
} from "./arquivos-exemplo";
import {
  type EstadoImportar,
  type Fase,
  type Rejeicao,
  cruzar,
  naoCombinam,
  podeEnviar,
  relatorio,
} from "./importar";
import { LinhasArquivos, Status, useImportar } from "./importar-cartao";
import type { PropsImportar } from "./rotas";

function baixar(nome: string, texto: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------- entrada

/** Baixa o par (lote + demonstrativo) de um exemplo, para arrastar de volta como arquivo real. */
function MenuExemplos({ exemplos }: { exemplos: readonly ArquivoExemplo[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">
          <Download data-icon="inline-start" />
          Arquivos de exemplo
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {exemplos.map((r) => (
          <DropdownMenuItem
            key={r.id}
            onSelect={() => {
              baixar(r.nomeLote, r.exemplo.xml, "application/xml");
              baixar(
                r.nomeDemonstrativo,
                JSON.stringify(r.exemplo.demonstrativo, null, 2),
                "application/json",
              );
            }}
          >
            {r.operadora} · {competenciaCurta(r.competencia)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ---------------------------------------------------------------- resultado

/** Uma frase em vez de breadcrumb: até onde o lote chegou. */
function Percurso({ rejeicao }: { rejeicao: Rejeicao }) {
  const [tiss, contrato] = rejeicao.etapas;
  return (
    <p className="text-xs text-muted-foreground">
      {tiss?.ok
        ? `Passou no padrão TISS. Parou no ${contrato?.nome.toLowerCase()}; a conciliação não chegou a rodar.`
        : "Parou no padrão TISS; o contrato e a conciliação não chegaram a rodar."}
    </p>
  );
}

export const TITULO_REJEICAO: Record<Rejeicao["motivo"], string> = {
  xsd: "O XML não segue o padrão TISS 4.03.00",
  contrato: "O lote não cumpre o contrato da operadora",
  ilegivel: "Não foi possível ler o XML",
};

function Rejeitado({ rejeicao, arquivo }: { rejeicao: Rejeicao; arquivo: string }) {
  const [copiado, setCopiado] = useState(false);
  const [tecnico, setTecnico] = useState(false);
  const grupos = agruparPorProblema(rejeicao.problemas);
  const titulo = TITULO_REJEICAO[rejeicao.motivo];
  const texto = relatorio(arquivo, rejeicao);

  async function copiar() {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  }

  return (
    <section aria-labelledby="titulo-rejeicao" className="space-y-3">
      <div role="alert" className="space-y-1">
        <h3 id="titulo-rejeicao" className="text-corpo font-semibold">
          {titulo}
        </h3>
        <Percurso rejeicao={rejeicao} />
      </div>
      <ul className="divide-y rounded-md border">
        {grupos.map((g) => (
          <li key={g.texto} className="px-3 py-2.5">
            <p className="text-corpo">
              {g.guias.length === 0
                ? g.texto
                : g.guias.length === 1
                  ? `Guia ${guiaCurta(g.guias[0] ?? "")}: ${g.texto}`
                  : g.texto.replace(/\.$/, ` em ${g.guias.length} guias.`)}
            </p>
            {g.guias.length > 1 ? (
              <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                {g.guias.map(guiaCurta).join(", ")}
              </p>
            ) : null}
            {tecnico ? (
              <p className="mt-1.5 break-words font-mono text-[11px] leading-relaxed text-muted-foreground">
                {g.tecnicos.join(" · ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => void copiar()}>
          {copiado ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
          {copiado ? "Copiado" : "Copiar problemas"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            baixar(
              `${arquivo.replace(/\.xml$/i, "")}-problemas.txt`,
              texto,
              "text/plain;charset=utf-8",
            )
          }
        >
          <Download data-icon="inline-start" />
          Baixar relatório
        </Button>
        <Button
          variant="link"
          size="sm"
          className="ml-auto text-muted-foreground"
          aria-pressed={tecnico}
          onClick={() => setTecnico((v) => !v)}
        >
          {tecnico ? "Ocultar mensagens técnicas" : "Ver mensagens técnicas"}
        </Button>
      </div>
    </section>
  );
}

function Aviso({
  titulo,
  children,
  acao,
}: { titulo: string; children: ReactNode; acao: ReactNode }) {
  return (
    <section role="alert" className="space-y-2 rounded-md border p-3">
      <h3 className="text-corpo font-semibold">{titulo}</h3>
      <p className="text-corpo text-muted-foreground">{children}</p>
      {acao}
    </section>
  );
}

function Resultado({
  fase,
  arquivo,
  onVerLote,
  onAceito,
  onTentar,
}: {
  fase: Fase;
  arquivo: string | null;
  onVerLote: (id: string) => void;
  onAceito: PropsImportar["onAceito"];
  onTentar: () => void;
}) {
  if (fase.tipo === "conferindo")
    return (
      <output className="block text-corpo text-muted-foreground">
        Conferindo o padrão TISS, o contrato e o demonstrativo…
      </output>
    );
  if (fase.tipo === "rejeitado" && arquivo)
    return <Rejeitado rejeicao={fase.rejeicao} arquivo={arquivo} />;
  if (fase.tipo === "duplicado")
    return (
      <Aviso
        titulo="Este lote já foi importado"
        acao={
          <Button size="sm" variant="outline" onClick={() => onVerLote(fase.loteId)}>
            Ver as glosas desse lote
            <ArrowRight data-icon="inline-end" />
          </Button>
        }
      >
        Importar de novo duplicaria as glosas na fila.
      </Aviso>
    );
  if (fase.tipo === "falha")
    return (
      <Aviso
        titulo="Não deu para conferir agora"
        acao={
          <Button size="sm" variant="outline" onClick={onTentar}>
            <RotateCcw data-icon="inline-start" />
            Tentar de novo
          </Button>
        }
      >
        {fase.mensagem} Os arquivos continuam escolhidos.
      </Aviso>
    );
  if (fase.tipo === "ressalvas")
    return (
      <Aviso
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
        {fase.semCorrespondencia} linhas do demonstrativo não batem com nenhuma guia do lote. Pode
        ser pagamento de outro lote: vale conferir com a operadora.
      </Aviso>
    );
  return null;
}

/** Botão principal do rodapé: o rótulo diz o que vai acontecer. */
function BotaoImportar({
  estado,
  naoCombinam: nc,
  onEnviar,
}: {
  estado: EstadoImportar;
  naoCombinam: boolean;
  onEnviar: () => void;
}) {
  const { fase } = estado;
  if (fase.tipo === "ressalvas" || fase.tipo === "duplicado") return null;
  return (
    <Button onClick={onEnviar} disabled={!podeEnviar(estado)}>
      {fase.tipo === "conferindo"
        ? "Conferindo…"
        : nc
          ? "Importar assim mesmo"
          : "Conferir e importar"}
    </Button>
  );
}

// ---------------------------------------------------------------- painel

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** Arquivos soltos na fila antes do modal abrir: o painel pega ao montar. */
let pendentes: File[] = [];
export function entregarArquivos(arquivos: FileList | File[]) {
  pendentes = [...arquivos];
}

/** Arquivo colado (Ctrl+V / ⌘V) de fora de um campo de texto. */
function useColar(receber: (f: File[]) => void) {
  useEffect(() => {
    const colar = (e: ClipboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, [contenteditable='true']")) return;
      const arquivos = [...(e.clipboardData?.files ?? [])];
      if (arquivos.length === 0) return;
      e.preventDefault();
      receber(arquivos);
    };
    window.addEventListener("paste", colar);
    return () => window.removeEventListener("paste", colar);
  }, [receber]);
}

/** Conteúdo do painel "Importar lote": o painel inteiro aceita arquivo solto. */
/** `embutido`: fora do modal (primeiro uso, na própria página), sem o título do diálogo. */
export function Upload({ embutido, ...props }: PropsImportar & { embutido?: boolean }) {
  const imp = useImportar(props);
  const { estado } = imp;
  const receberRef = useRef(imp.receber);
  receberRef.current = imp.receber;
  const receberArquivos = useCallback((f: File[]) => void receberRef.current(f), []);
  useColar(receberArquivos);
  useEffect(() => {
    if (pendentes.length === 0) return;
    const f = pendentes;
    pendentes = [];
    receberArquivos(f);
  }, [receberArquivos]);
  // Avisa só quando muda: o callback é recriado a cada render de quem abriu o painel.
  const conferindoRef = useRef(props.onConferindo);
  conferindoRef.current = props.onConferindo;
  const conferindo = estado.fase.tipo === "conferindo" || estado.fase.tipo === "aceito";
  useEffect(() => {
    conferindoRef.current?.(conferindo);
  }, [conferindo]);
  const { onRejeitado } = props;
  const rejeicao = estado.fase.tipo === "rejeitado" ? estado.fase.rejeicao : null;
  const arquivo = estado.xml?.nome ?? "lote";
  useEffect(() => {
    if (rejeicao) onRejeitado?.({ arquivo, motivo: TITULO_REJEICAO[rejeicao.motivo] });
  }, [rejeicao, arquivo, onRejeitado]);
  const input = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const abrir = () => input.current?.click();
  const nc = Boolean(
    estado.xml && estado.dem && naoCombinam(cruzar(estado.xml.dados, estado.dem.dados)),
  );

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastando(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setArrastando(false);
        void imp.receber(e.dataTransfer.files);
      }}
    >
      {embutido ? (
        <p className="px-5 pt-5 pb-3 text-corpo text-muted-foreground">
          <Status imp={imp} />
        </p>
      ) : (
        <DialogHeader className="px-5 pt-5 pb-4">
          <DialogTitle>Importar lote</DialogTitle>
          <DialogDescription className="text-corpo">
            <Status imp={imp} />
          </DialogDescription>
        </DialogHeader>
      )}
      <input
        ref={input}
        type="file"
        multiple
        accept=".xml,.json,text/xml,application/xml,application/json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(ev) => {
          void imp.receber(ev.target.files);
          ev.target.value = "";
        }}
      />
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5">
        <LinhasArquivos imp={imp} onEscolher={abrir} arrastando={arrastando} />
        <p className="hidden text-xs text-muted-foreground sm:block">
          Arraste os arquivos para cá ou cole com {MAC ? "⌘V" : "Ctrl+V"}.
        </p>
        {estado.invalido ? (
          <p role="alert" className="text-xs text-destructive">
            {estado.invalido.nome}: {estado.invalido.mensagem}
          </p>
        ) : null}
        <Resultado
          fase={estado.fase}
          arquivo={estado.xml?.nome ?? null}
          onVerLote={props.onVerLote}
          onAceito={props.onAceito}
          onTentar={() => void imp.enviar()}
        />
      </div>
      <footer className="flex items-center justify-between gap-3 border-t px-5 py-3">
        <MenuExemplos exemplos={imp.exemplos} />
        <BotaoImportar estado={estado} naoCombinam={nc} onEnviar={() => void imp.enviar()} />
      </footer>
    </div>
  );
}
