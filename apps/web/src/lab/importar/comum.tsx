import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Copy, Download, RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import type { ExemploLote } from "../../api";
import {
  type EstadoImportar,
  type Fase,
  type Rejeicao,
  inicial,
  podeEnviar,
  relatorio,
  transicao,
} from "../../importar";
import { rotuloOperadora } from "../../modelo-fila";
import type { PropsImportar } from "../../rotas";
import { type ArquivoRecebido, agruparPorProblema, arquivosRecebidos, guiaCurta } from "./dados";

/** PROTÓTIPO (/lab). Estado e resultado comuns às variantes do "Importar lote". */

export function useImportar({ cliente, onAceito }: Pick<PropsImportar, "cliente" | "onAceito">) {
  const [estado, despachar] = useReducer(transicao, inicial);
  const [exemplos, setExemplos] = useState<ExemploLote[]>([]);
  const [operadoras, setOperadoras] = useState<Map<string, string>>(new Map());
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

  /** Arquivo recebido: o lote e o demonstrativo dele vêm juntos, como baixados do portal. */
  function escolher(r: ArquivoRecebido, so?: "xml" | "dem") {
    if (so !== "dem") despachar({ tipo: "xml", nome: r.nomeLote, texto: r.exemplo.xml });
    if (so !== "xml")
      despachar({
        tipo: "dem",
        nome: r.nomeDemonstrativo,
        texto: JSON.stringify(r.exemplo.demonstrativo),
      });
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

  return {
    estado,
    despachar,
    recebidos: arquivosRecebidos(exemplos, operadoras),
    operadoras,
    receber,
    escolher,
    enviar,
  };
}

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

function Rejeitado({ rejeicao, arquivo }: { rejeicao: Rejeicao; arquivo: string }) {
  const [copiado, setCopiado] = useState(false);
  const [tecnico, setTecnico] = useState(false);
  const grupos = agruparPorProblema(rejeicao.problemas);
  const titulo = {
    xsd: "O XML não segue o padrão TISS 4.03.00",
    contrato: "O lote não cumpre o contrato da operadora",
    ilegivel: "Não foi possível ler o XML",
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
        <Button variant="outline" size="sm" onClick={baixar}>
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

/** O que aparece depois de conferir, igual nas três variantes (a variação é na entrada). */
export function Resultado({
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
export function BotaoImportar({
  estado,
  naoCombinam,
  onEnviar,
  className,
}: {
  estado: EstadoImportar;
  naoCombinam: boolean;
  onEnviar: () => void;
  className?: string;
}) {
  const { fase } = estado;
  if (fase.tipo === "ressalvas" || fase.tipo === "duplicado") return null;
  const conferindo = fase.tipo === "conferindo";
  return (
    <Button className={cn(className)} onClick={onEnviar} disabled={!podeEnviar(estado)}>
      {conferindo ? "Conferindo…" : naoCombinam ? "Importar assim mesmo" : "Conferir e importar"}
    </Button>
  );
}

// ---------------------------------------------------------------- picker (fora do design system)

export type Variante = { id: string; nome: string };

export function useVariante(variantes: readonly Variante[]) {
  const ler = () => {
    const v = new URLSearchParams(window.location.search).get("variant");
    return variantes.some((x) => x.id === v) ? (v as string) : (variantes[0]?.id ?? "");
  };
  const [ativa, setAtiva] = useState(ler);
  const escolher = (id: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set("variant", id);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
    setAtiva(id);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: atalhos fixos
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, [contenteditable]")) return;
      const i = variantes.findIndex((v) => v.id === ler());
      const n = Number(e.key);
      if (n >= 1 && n <= variantes.length) escolher(variantes[n - 1]?.id ?? "");
      else if (e.key === "ArrowRight" && e.altKey)
        escolher(variantes[(i + 1) % variantes.length]?.id ?? "");
      else if (e.key === "ArrowLeft" && e.altKey)
        escolher(variantes[(i - 1 + variantes.length) % variantes.length]?.id ?? "");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  return [ativa, escolher] as const;
}

const estilo = `
.variant-picker{position:fixed;bottom:24px;left:24px;z-index:2147483647;display:flex;gap:2px;padding:4px;border-radius:999px;background:rgb(20 20 20/.9);box-shadow:inset 0 0 0 1px rgb(255 255 255/.1),0 8px 24px rgb(0 0 0/.25);font:13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none;pointer-events:auto}
.variant-picker button{padding:7px 14px;border:0;border-radius:999px;background:none;color:rgb(255 255 255/.6);cursor:pointer}
.variant-picker button:hover{color:rgb(255 255 255/.85)}
.variant-picker button[aria-current="true"]{background:rgb(255 255 255/.14);color:#fff}
.variant-picker button:focus-visible{outline:2px solid rgb(255 255 255/.7);outline-offset:2px}`;

export function Picker({
  variantes,
  ativa,
  onEscolher,
}: { variantes: readonly Variante[]; ativa: string; onEscolher: (id: string) => void }) {
  return (
    <>
      <style>{estilo}</style>
      <nav className="variant-picker" aria-label="Variantes do Importar lote">
        {variantes.map((v, i) => (
          <button
            key={v.id}
            type="button"
            aria-current={v.id === ativa ? "true" : undefined}
            title={`Tecla ${i + 1}`}
            onClick={() => onEscolher(v.id)}
          >
            {v.nome}
          </button>
        ))}
      </nav>
    </>
  );
}
