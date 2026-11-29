import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check, FileCode, FileText, TriangleAlert, X } from "lucide-react";
import { useEffect, useReducer, useRef, useState } from "react";
import type { ExemploLote } from "./api";
import { arquivosExemplo, competenciaCurta } from "./arquivos-exemplo";
import {
  type EstadoImportar,
  cruzar,
  inicial,
  naoCombinam,
  podeEnviar,
  transicao,
} from "./importar";
import { rotuloOperadora } from "./modelo-fila";
import type { PropsImportar } from "./rotas";

/** Estado do "Importar lote" e o cartão dos dois arquivos (lote faturado e demonstrativo). */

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
  // Aceito sem ressalvas: quem abriu o painel fecha e mostra as glosas na fila.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só reage à mudança de fase
  useEffect(() => {
    if (fase.tipo === "aceito") void onAceito({ id: fase.loteId, semCorrespondencia: 0 });
  }, [fase]);

  async function receber(arquivos: FileList | File[] | null) {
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

  return {
    estado,
    despachar,
    exemplos: arquivosExemplo(exemplos, operadoras),
    operadoras,
    receber,
    enviar,
  };
}

export type Imp = ReturnType<typeof useImportar>;

// ---------------------------------------------------------------- arquivos

export type Qual = "xml" | "dem";

export const ARQ = {
  xml: { titulo: "Lote faturado", origem: "XML TISS do sistema de faturamento", Icone: FileCode },
  dem: { titulo: "Demonstrativo", origem: "JSON baixado do portal da operadora", Icone: FileText },
} as const;

export function useLeitura(imp: Imp) {
  const { xml, dem } = imp.estado;
  const lote = xml
    ? {
        operadora:
          (xml.dados.registroANS && imp.operadoras.get(xml.dados.registroANS)) || "Operadora",
        competencia: competenciaCurta(xml.dados.competencia),
        guias: xml.dados.guias.length,
        faturado: xml.dados.valorFaturado,
      }
    : null;
  const c = xml && dem ? cruzar(xml.dados, dem.dados) : null;
  return {
    lote,
    cruz: c ? { ...c, ruim: naoCombinam(c) } : null,
    glosas: dem?.dados.comGlosa ?? null,
    naoPago: xml && dem ? Math.max(0, xml.dados.valorFaturado - dem.dados.valorPago) : null,
  };
}

export function Selo({ imp }: { imp: Imp }) {
  const { cruz } = useLeitura(imp);
  if (!cruz) return null;
  return cruz.ruim ? (
    <Badge variant="outline" className="bg-background text-warning-foreground">
      <TriangleAlert aria-hidden="true" />
      Outro lote?
    </Badge>
  ) : (
    <Badge variant="outline" className="bg-background text-success-foreground">
      <Check aria-hidden="true" />
      {cruz.noDemonstrativo}/{cruz.guiasLote} guias
    </Badge>
  );
}

export function Remover({ imp, qual, nome }: { imp: Imp; qual: Qual; nome: string }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Remover ${nome}`}
      className="text-muted-foreground"
      onClick={() => imp.despachar({ tipo: "remover", qual })}
    >
      <X aria-hidden="true" />
    </Button>
  );
}

// ---------------------------------------------------------------- linha de arquivo

/** Os dois espaços aparecem desde o início: dá para ver o que falta antes de soltar. */
export function Item({ imp, qual, onEscolher }: { imp: Imp; qual: Qual; onEscolher: () => void }) {
  const a = ARQ[qual];
  const nome = qual === "xml" ? imp.estado.xml?.nome : imp.estado.dem?.nome;
  return (
    <div className="flex items-center gap-3 py-3">
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md",
          nome ? "bg-success/15 text-success-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        {nome ? (
          <Check className="size-4" strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <a.Icone className="size-4" strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-corpo font-medium">{a.titulo}</span>
        <span className="block truncate text-xs text-muted-foreground" title={nome ?? undefined}>
          {nome ?? a.origem}
        </span>
      </span>
      {nome ? (
        <Remover imp={imp} qual={qual} nome={nome} />
      ) : (
        <Button variant="outline" size="sm" onClick={onEscolher}>
          Escolher
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- comum às listas

export function useStatus(imp: Imp) {
  const { lote, cruz, glosas } = useLeitura(imp);
  const faltam = (imp.estado.xml ? 0 : 1) + (imp.estado.dem ? 0 : 1);
  const pronto = faltam === 0;
  return {
    faltam,
    titulo: pronto
      ? "Pronto para importar"
      : `Falta${faltam > 1 ? "m" : ""} ${faltam} de 2 arquivos`,
    resultado:
      lote && glosas !== null && cruz && !cruz.ruim
        ? { texto: `${lote.operadora} · ${lote.competencia}`, glosas }
        : null,
  };
}

/** O status em uma frase: o que falta, o que entra na fila, ou o aviso de lote trocado. */
export function Status({ imp }: { imp: Imp }) {
  const s = useStatus(imp);
  const { cruz } = useLeitura(imp);
  if (cruz?.ruim)
    return (
      <span className="inline-flex items-center gap-1.5 text-warning-foreground">
        <TriangleAlert className="size-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />O
        demonstrativo parece ser de outro lote.
      </span>
    );
  if (s.resultado)
    return (
      <span>
        <span className="font-medium text-foreground">{s.resultado.glosas} glosas</span> de{" "}
        {s.resultado.texto} entram na fila.
      </span>
    );
  return <span>{s.titulo}</span>;
}

/** As duas linhas direto no modal: sem cartão aninhado, divisórias só entre elas. */
export function LinhasArquivos(p: { imp: Imp; onEscolher: () => void; arrastando: boolean }) {
  return (
    <div
      className={cn(
        "-mx-5 divide-y border-t px-5 transition-colors",
        p.arrastando && "bg-muted/60",
      )}
    >
      <Item imp={p.imp} qual="xml" onEscolher={p.onEscolher} />
      <Item imp={p.imp} qual="dem" onEscolher={p.onEscolher} />
    </div>
  );
}
