import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronDown, ChevronUp, PanelRight } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ItemFila } from "../../api";
import { OperadoraRotulo } from "../../operadoras";
import { motivoDe } from "../motivos";
import { Moeda, Prazo } from "./comuns";

/**
 * Topo da revisão: a pergunta da tela é "este recurso pode ser enviado como está?", e o topo
 * só diz qual glosa é. Com quem é a disputa e onde achar (operadora, guia), quanto foi recusado
 * (o título), por quê e até quando dá para recorrer. Retorno esperado e chance respondem "vale
 * recorrer?", que é pergunta da fila, não desta tela.
 */
const Ponto = () => <span aria-hidden="true">·</span>;

export function CabecalhoRevisao({ item }: { item: ItemFila }) {
  const guia = item.guiaNumero.split("-").at(-1) ?? item.guiaNumero;
  return (
    <header className="space-y-1.5">
      <p className="flex flex-wrap items-center gap-x-1.5 text-corpo text-muted-foreground">
        <OperadoraRotulo id={item.operadoraId} />
        <Ponto />
        Guia {guia}
      </p>
      <h1 className="text-3xl font-semibold tracking-tight">
        <Moeda centavos={item.valorGlosado} />
        <span className="sr-only"> glosados</span>
      </h1>
      <p className="flex flex-wrap items-center gap-x-1.5 text-destaque text-muted-foreground">
        Glosa {item.codigoGlosa} <Ponto /> {motivoDe(item)} <Ponto />
        <Prazo dias={item.diasRestantes} frase />
      </p>
    </header>
  );
}

/** Lugar que o topo do app (telas.tsx) deixa na revisão, para a barra não virar uma segunda. */
export const ID_TOPO_REVISAO = "topo-revisao";

/**
 * Voltar, documentos e ↑↓. No app vai para o topo (uma barra só); fora dele (/lab), onde o
 * topo não tem esse lugar, fica no alto da página.
 */
export function BarraRevisao({
  onVoltar,
  anterior,
  proxima,
  documentos,
}: {
  onVoltar: () => void;
  anterior: (() => void) | null;
  proxima: (() => void) | null;
  documentos: { aberto: boolean; onAlternar: () => void } | null;
}) {
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  const [procurou, setProcurou] = useState(false);
  // A cada render: o lugar no topo nasce no mesmo commit da rota, mas pode trocar de nó.
  useLayoutEffect(() => {
    const el = document.getElementById(ID_TOPO_REVISAO);
    if (el !== lugar) setLugar(el);
    if (!procurou) setProcurou(true);
  });
  // O lugar pode nascer depois (a rota marca "na revisão" um render mais tarde): sem isto a barra
  // ficava na página, embaixo de um topo vazio, até algo re-renderizar.
  useEffect(() => {
    const achar = () => setLugar(document.getElementById(ID_TOPO_REVISAO));
    const obs = new MutationObserver(achar);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  if (!procurou) return null;
  const conteudo = (
    <>
      <Button variant="ghost" size="sm" className="-ml-2" onClick={onVoltar}>
        <ArrowLeft data-icon="inline-start" />
        Glosas
      </Button>
      <div className="ml-auto flex items-center gap-1">
        {documentos ? (
          <Button
            size="sm"
            variant={documentos.aberto ? "secondary" : "ghost"}
            aria-pressed={documentos.aberto}
            aria-controls="painel-documentos"
            className="mr-1 hidden lg:inline-flex"
            onClick={documentos.onAlternar}
          >
            <PanelRight data-icon="inline-start" />
            Documentos
          </Button>
        ) : null}
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Glosa anterior"
          aria-keyshortcuts="K"
          title="Glosa anterior (K)"
          disabled={!anterior}
          onClick={() => anterior?.()}
        >
          <ChevronUp />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Próxima glosa"
          aria-keyshortcuts="J"
          title="Próxima glosa (J)"
          disabled={!proxima}
          onClick={() => proxima?.()}
        >
          <ChevronDown />
        </Button>
      </div>
    </>
  );
  if (lugar)
    return createPortal(<div className="mr-2 flex flex-1 items-center">{conteudo}</div>, lugar);
  return <div className="flex items-center gap-3 border-b px-5 py-2.5">{conteudo}</div>;
}
