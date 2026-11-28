import { IconTile } from "@/components/reui/icon-tile";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  Copy,
  FileX,
  SearchX,
  Upload,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useDados } from "../../dados";
import { rotuloOperadora } from "../../modelo-fila";
import { PainelImportar, Rolagem } from "../../telas";
import { Prazo, reais } from "../versoes/comuns";

/**
 * PROTÓTIPO (/lab/telas/lotes). A tela responde: "tem lote travado me fazendo perder dinheiro?".
 * Pendências primeiro, uma ação por pendência; os lotes sem problema ficam recolhidos.
 * As pendências são inventadas (a API não guarda lote recusado nem lote sem demonstrativo).
 * A tecla 0 alterna entre "com pendências" e "nada travado".
 * "Importar lote" e "Importar lote corrigido" abrem o mesmo painel de Glosas.
 */

type Tipo = "recusado" | "sem_demonstrativo" | "sem_guia";
type Pendencia = {
  id: string;
  tipo: Tipo;
  operadora: string;
  /** O que aconteceu, numa frase. */
  titulo: string;
  /** Por que importa e o que fazer, numa frase. */
  detalhe: string;
  /** Faturado parado por causa disso, em centavos. */
  valor: number;
  /** Dias até perder o direito; null quando não há prazo correndo. */
  dias: number | null;
  rotuloPrazo: string;
  acao: { rotulo: string; icone: ReactNode };
  /** Linhas para conferir (só "sem_guia"). */
  linhas?: { guia: string; procedimento: string; valor: number }[];
};
type Processado = { id: string; operadora: string; competencia: string; glosas: number };

// Ícones no tom do sistema (neutros). A cor fica só no ponto do prazo, como na tabela de Glosas.
const ICONE: Record<Tipo, ReactNode> = {
  recusado: <FileX aria-hidden="true" />,
  sem_demonstrativo: <Clock aria-hidden="true" />,
  sem_guia: <SearchX aria-hidden="true" />,
};

function useLotes() {
  const { fila } = useDados();
  const ops = [...new Set(fila?.ativa.map((i) => rotuloOperadora(i.operadoraId)) ?? [])];
  const op = (i: number) => ops[i] ?? ["Ipê Saúde", "Vértice Saúde", "Maré Assistência"][i] ?? "";
  const pendencias: Pendencia[] = [
    {
      id: "p1",
      tipo: "recusado",
      operadora: op(0),
      titulo: `A ${op(0)} recusou o lote de novembro`,
      detalhe:
        "Guia 2026114102 com valor total fora do padrão da ANS. Corrija no sistema de faturamento e importe o lote de novo.",
      valor: 4_832_000,
      dias: 6,
      rotuloPrazo: "para reenviar",
      acao: { rotulo: "Importar lote corrigido", icone: <Upload aria-hidden="true" /> },
    },
    {
      id: "p2",
      tipo: "sem_demonstrativo",
      operadora: op(1),
      titulo: `A ${op(1)} não mandou o demonstrativo de outubro`,
      detalhe:
        "Sem ele não dá para saber o que foi glosado. O contrato prevê resposta em 30 dias e já se passaram 41.",
      valor: 6_190_000,
      dias: 19,
      rotuloPrazo: "de prazo de recurso",
      acao: { rotulo: "Copiar cobrança", icone: <Copy aria-hidden="true" /> },
    },
    {
      id: "p3",
      tipo: "sem_guia",
      operadora: op(2),
      titulo: `3 linhas do demonstrativo da ${op(2)} não batem com nenhuma guia`,
      detalhe:
        "Podem ser glosas que ficaram fora da fila. Confira o número da guia com a operadora.",
      valor: 218_000,
      dias: null,
      rotuloPrazo: "",
      acao: { rotulo: "Ver linhas", icone: <ChevronRight aria-hidden="true" /> },
      linhas: [
        { guia: "2026118830", procedimento: "40304361 · Hemograma", valor: 4_200 },
        { guia: "2026118831", procedimento: "40901122 · Ultrassom de abdome", valor: 18_600 },
        { guia: "2026119000", procedimento: "10101012 · Consulta", valor: 195_000 },
      ],
    },
  ];
  const porLote = new Map<string, Processado>();
  for (const i of fila?.ativa ?? []) {
    const p = porLote.get(i.loteId);
    if (p) p.glosas++;
    else
      porLote.set(i.loteId, {
        id: i.loteId,
        operadora: rotuloOperadora(i.operadoraId),
        competencia: ["set/26", "out/26", "nov/26"][porLote.size % 3] ?? "",
        glosas: 1,
      });
  }
  return { pendencias, processados: [...porLote.values()], carregado: Boolean(fila) };
}

function useVazio() {
  const ler = () => new URLSearchParams(window.location.search).get("vazio") === "1";
  const [vazio, setVazio] = useState(ler);
  const alternar = () => {
    const q = new URLSearchParams(window.location.search);
    if (ler()) q.delete("vazio");
    else q.set("vazio", "1");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
    setVazio(!vazio);
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "0") alternar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });
  return [vazio, alternar] as const;
}

function Cabecalho({ onImportar }: { onImportar: () => void }) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-destaque font-semibold">Lotes</h1>
        <p className="max-w-prose text-corpo text-muted-foreground">
          Cada lote enviado à operadora volta com um demonstrativo do que foi pago e glosado. As
          glosas só entram na fila depois que os dois são importados.
        </p>
      </div>
      <Button size="sm" variant="outline" onClick={onImportar}>
        <Upload aria-hidden="true" />
        Importar lote
      </Button>
    </header>
  );
}

function NadaTravado() {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-4">
      <IconTile size="sm">
        <CircleCheck aria-hidden="true" />
      </IconTile>
      <div>
        <p className="text-corpo font-medium">Nada travado</p>
        <p className="text-xs text-muted-foreground">
          Todos os lotes e demonstrativos foram importados. Quando chegar um demonstrativo novo,
          importe para as glosas entrarem na fila.
        </p>
      </div>
    </div>
  );
}

function Historico({ processados }: { processados: Processado[] }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex items-center gap-1 text-corpo text-muted-foreground hover:text-foreground">
        <ChevronRight
          className="size-3.5 transition-transform group-data-[state=open]:rotate-90"
          aria-hidden="true"
        />
        {processados.length} lotes importados sem problema
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 divide-y rounded-lg border text-corpo">
          {processados.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2">
              <Check className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="flex-1">
                {p.operadora} · {p.competencia}
              </span>
              <span className="text-muted-foreground tabular-nums">{p.glosas} glosas na fila</span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

function Linha({ p, onImportar }: { p: Pendencia; onImportar: () => void }) {
  const [aberta, setAberta] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const agir = () => {
    if (p.tipo === "recusado") onImportar();
    else if (p.tipo === "sem_guia") setAberta(!aberta);
    else {
      void navigator.clipboard?.writeText(
        `À ${p.operadora}: o lote de outubro/2026 foi enviado há 41 dias e ainda não recebemos o demonstrativo de análise de conta, previsto em 30 dias pelo contrato. Podem enviar? Obrigado.`,
      );
      setCopiado(true);
    }
  };
  return (
    <li>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 p-4 md:grid-cols-[auto_1fr_6.5rem_10rem_11.5rem]">
        <IconTile size="sm">{ICONE[p.tipo]}</IconTile>
        <div className="min-w-0">
          <p className="text-corpo font-medium">{p.titulo}</p>
          <p className="text-xs text-muted-foreground">{p.detalhe}</p>
        </div>
        <p className="hidden text-right text-corpo tabular-nums md:block">{reais(p.valor)}</p>
        <p className="hidden text-xs md:block">
          {p.dias === null ? (
            <span className="text-muted-foreground">sem prazo correndo</span>
          ) : (
            <>
              <Prazo dias={p.dias} /> <span className="text-muted-foreground">{p.rotuloPrazo}</span>
            </>
          )}
        </p>
        <Button
          size="sm"
          variant="outline"
          className="justify-self-end"
          onClick={agir}
          aria-expanded={p.linhas ? aberta : undefined}
        >
          {copiado ? <Check aria-hidden="true" /> : p.acao.icone}
          {copiado ? "Cobrança copiada" : p.acao.rotulo}
        </Button>
      </div>
      {aberta && p.linhas ? (
        <ul className="mx-4 mb-4 divide-y rounded-md border bg-muted/30 text-xs">
          {p.linhas.map((l) => (
            <li key={l.guia} className="flex gap-4 px-3 py-2">
              <span className="tabular-nums">Guia {l.guia}</span>
              <span className="flex-1 text-muted-foreground">{l.procedimento}</span>
              <span className="tabular-nums">{reais(l.valor)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function Pendencias({
  pendencias,
  onImportar,
}: { pendencias: Pendencia[]; onImportar: () => void }) {
  const total = pendencias.reduce((s, p) => s + p.valor, 0);
  return (
    <section aria-labelledby="pendencias" className="space-y-2">
      <div>
        <h2 id="pendencias" className="text-corpo font-semibold">
          {pendencias.length} {pendencias.length === 1 ? "precisa" : "precisam"} de você
        </h2>
        <p className="text-xs text-muted-foreground">
          {reais(total)} faturados estão parados aqui, e o prazo de recurso continua correndo.
        </p>
      </div>
      <ul className="divide-y rounded-lg border">
        {pendencias.map((p) => (
          <Linha key={p.id} p={p} onImportar={onImportar} />
        ))}
      </ul>
    </section>
  );
}

export function TelaLotes() {
  const { pendencias: todas, processados, carregado } = useLotes();
  const [vazio, alternar] = useVazio();
  const [importando, setImportando] = useState(false);
  const navigate = useNavigate();
  const pendencias = vazio ? [] : todas;
  const abrir = () => setImportando(true);
  // Lote aceito: vai para Glosas com as glosas novas marcadas, como no painel de lá.
  const verLote = (lote: string, sem?: number) =>
    navigate({ to: "/glosas", search: { lote, sem: sem || undefined } });
  return (
    <Rolagem>
      <Cabecalho onImportar={abrir} />
      {carregado ? (
        <>
          {pendencias.length === 0 ? (
            <NadaTravado />
          ) : (
            <Pendencias pendencias={pendencias} onImportar={abrir} />
          )}
          <Historico processados={processados} />
        </>
      ) : (
        <p className="text-corpo text-muted-foreground">Carregando os lotes…</p>
      )}
      <PainelImportar
        aberto={importando}
        onFechar={() => setImportando(false)}
        onVerLote={(id) => verLote(id)}
        onAceito={(l) => verLote(l.id, l.semCorrespondencia)}
      />
      <button
        type="button"
        onClick={alternar}
        title="Tecla 0"
        className="fixed right-6 bottom-6 z-50 rounded-full bg-neutral-900/90 px-3.5 py-2 text-[13px] text-white/80 shadow-lg hover:text-white"
      >
        {vazio ? "Ver com pendências" : "Ver nada travado"}
      </button>
    </Rolagem>
  );
}
