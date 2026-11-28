import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  ListFilter,
  Search,
  SlidersHorizontal,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import type { ItemFila } from "./api";
import { Valor, prazoTexto, reais } from "./lab/versoes/comuns";
import {
  CORTE_PADRAO,
  JANELA_URGENTE_DIAS,
  agrupar,
  estimativa,
  soma,
  vencendo,
} from "./lab/versoes/regras";
import { rotuloOperadora } from "./modelo-fila";
import { OperadoraRotulo } from "./operadoras";

/**
 * Topo de /glosas: cartão com o total em aberto, a estimativa de volta e a faixa de urgência;
 * e a barra da tabela: busca, operadora, prazo e corte. Os filtros moram na URL (rotas.tsx).
 */

const nomeCurto = (id: string) => rotuloOperadora(id).replace(/^Operadora /, "");
const glosas = (n: number) => `${n} ${n === 1 ? "glosa" : "glosas"}`;

export type Filtros = {
  operadora: string | null;
  busca: string;
  /** Só as que vencem em até N dias; null = qualquer prazo. */
  prazo: number | null;
  corte: number;
};

type Ctx = {
  ativa: ItemFila[];
  itens: ItemFila[];
  operadoras: string[];
  f: Filtros;
  set: (p: Partial<Filtros>) => void;
  abrir: (i: ItemFila) => void;
  importar: () => void;
};
export type PropsTopoGlosas = Ctx;

/* ───────────────────────── Topo (escolhido: cartão único, antiga B) ───────────────────────── */
// Verde (success) = o que volta. Amarelo (warning) = prazo curto.

export function TopoGlosas(c: Ctx) {
  const { ativa, f, set, abrir, importar } = c;
  const urgentes = ativa.filter((i) => i.diasRestantes <= JANELA_URGENTE_DIAS);
  const v = vencendo(ativa);
  const primeira = urgentes[0];
  return (
    // A parte de cima tem a borda normal; a faixa de urgência, embaixo, tem a sua borda amarela
    // inteira (topo, lados e base), como um bloco amarelo encaixado no cartão.
    <section>
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-4 border px-4 pt-3 pb-4",
          v.itens > 0 ? "rounded-t-lg border-b-0" : "rounded-lg",
        )}
      >
        <div>
          <h1 className="text-corpo font-medium text-muted-foreground">
            Glosas · {glosas(ativa.length)} no prazo
          </h1>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="text-2xl font-semibold tracking-tight">
              <Valor centavos={soma(ativa)} />
              <span className="ml-1.5 text-corpo font-normal text-muted-foreground">em aberto</span>
            </span>
            <span className="text-lg font-semibold tracking-tight text-success-foreground">
              <Valor centavos={estimativa(ativa)} />
              <span className="ml-1.5 text-corpo font-normal text-muted-foreground">
                estimados de volta
              </span>
            </span>
          </p>
        </div>
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={importar}>
          <UploadIcon data-icon="inline-start" aria-hidden="true" />
          Importar lote
        </Button>
      </div>
      {v.itens > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-lg border border-warning/40 bg-warning/5 px-4 py-2">
          <Clock className="size-3.5 shrink-0 text-warning-foreground" aria-hidden="true" />
          <p className="text-corpo">
            <span className="font-semibold tabular-nums">{reais(v.valor)}</span> vencem em{" "}
            {JANELA_URGENTE_DIAS} dias
            <span className="text-muted-foreground">
              {" "}
              · {glosas(v.itens)}
              {primeira ? `, a primeira ${prazoTexto(primeira.diasRestantes)}` : ""}
            </span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                set({ prazo: f.prazo === JANELA_URGENTE_DIAS ? null : JANELA_URGENTE_DIAS })
              }
            >
              {f.prazo === JANELA_URGENTE_DIAS ? "Ver todas" : "Ver só essas"}
            </Button>
            {primeira ? (
              <Button size="xs" onClick={() => abrir(primeira)}>
                Recorrer a primeira
                <ArrowRight data-icon="inline-end" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ───────────────────────── Popups dos filtros ───────────────────────── */

type OpcaoLista = { valor: string; rotulo: ReactNode; texto: string; n: number };

/** Combobox: digita para filtrar, ↑ ↓ para andar, Enter escolhe. */
function Combobox({
  opcoes,
  atual,
  escolher,
  placeholder,
}: {
  opcoes: OpcaoLista[];
  atual: string;
  escolher: (v: string) => void;
  placeholder: string;
}) {
  const [q, setQ] = useState("");
  const [foco, setFoco] = useState(0);
  const lista = opcoes.filter((o) => o.texto.toLowerCase().includes(q.trim().toLowerCase()));
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") setFoco((i) => Math.min(i + 1, lista.length - 1));
    else if (e.key === "ArrowUp") setFoco((i) => Math.max(i - 1, 0));
    else if (e.key === "Enter" && lista[foco]) escolher(lista[foco].valor);
    else return;
    e.preventDefault();
  };
  return (
    <div>
      <div className="flex items-center gap-2 border-b px-2.5">
        <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          // biome-ignore lint/a11y/noAutofocus: combobox recém-aberto, o foco vai para a busca
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setFoco(0);
          }}
          onKeyDown={tecla}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-9 w-full bg-transparent text-corpo outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div className="max-h-64 overflow-y-auto p-1">
        {lista.length === 0 ? (
          <p className="px-2 py-3 text-center text-corpo text-muted-foreground">Nada encontrado</p>
        ) : (
          lista.map((o, i) => (
            <button
              type="button"
              key={o.valor}
              tabIndex={-1}
              aria-pressed={o.valor === atual}
              onMouseEnter={() => setFoco(i)}
              onClick={() => escolher(o.valor)}
              className={cn(
                "flex h-8 w-full cursor-default items-center text-left gap-2 rounded-sm px-2 text-corpo",
                i === foco && "bg-muted",
              )}
            >
              <Check
                className={cn("size-3.5 shrink-0", o.valor === atual ? "opacity-100" : "opacity-0")}
                aria-hidden="true"
              />
              <span className="flex-1">{o.rotulo}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{o.n}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function MenuOperadora({ c, fechar }: { c: Ctx; fechar: () => void }) {
  const { ativa, operadoras, f, set } = c;
  const opcoes: OpcaoLista[] = [
    { valor: "", rotulo: "Todas", texto: "todas", n: ativa.length },
    ...operadoras.map((id) => ({
      valor: id,
      rotulo: <OperadoraRotulo id={id} />,
      texto: nomeCurto(id),
      n: ativa.filter((i) => i.operadoraId === id).length,
    })),
  ];
  return (
    <Combobox
      opcoes={opcoes}
      atual={f.operadora ?? ""}
      placeholder="Buscar operadora"
      escolher={(v) => {
        set({ operadora: v || null });
        fechar();
      }}
    />
  );
}

const PRAZOS = [0, 3, 7, 15, 30];
const textoPrazo = (d: number) => (d === 0 ? "Vence hoje" : `Até ${d} dias`);

function MenuPrazo({ c, fechar }: { c: Ctx; fechar: () => void }) {
  const { ativa, f, set } = c;
  const opcoes: OpcaoLista[] = [
    { valor: "", rotulo: "Qualquer prazo", texto: "qualquer", n: ativa.length },
    ...PRAZOS.map((d) => ({
      valor: String(d),
      rotulo: textoPrazo(d),
      texto: `${textoPrazo(d)} ${d}`,
      n: ativa.filter((i) => i.diasRestantes <= d).length,
    })),
  ];
  return (
    <Combobox
      opcoes={opcoes}
      atual={f.prazo === null ? "" : String(f.prazo)}
      placeholder="Buscar prazo"
      escolher={(v) => {
        set({ prazo: v === "" ? null : Number(v) });
        fechar();
      }}
    />
  );
}

const PRESETS = [0, 5000, 8000, 15000, 30000];

/** Corte: valores prontos para um clique, régua para o ajuste fino, o efeito numa linha. */
function MenuCorte({ c }: { c: Ctx; fechar: () => void }) {
  const { ativa, f, set } = c;
  const { vale } = agrupar(ativa, f.corte);
  return (
    <div className="space-y-3 p-2">
      <p className="text-corpo font-medium">Vale recorrer a partir de</p>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={String(f.corte)}
        onValueChange={(v) => v && set({ corte: Number(v) })}
        className="w-full"
      >
        {PRESETS.map((p) => (
          <ToggleGroupItem key={p} value={String(p)} className="flex-1 text-xs tabular-nums">
            {p === 0 ? "Todas" : reais(p).replace(",00", "")}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Slider
        value={[f.corte]}
        min={0}
        max={30_000}
        step={500}
        aria-label="Retorno esperado mínimo"
        onValueChange={(v) => set({ corte: v[0] ?? f.corte })}
      />
      <p className="text-corpo text-muted-foreground">
        <span className="font-medium tabular-nums text-foreground">{vale.length}</span> de{" "}
        {ativa.length} glosas acima de {reais(f.corte)}
      </p>
    </div>
  );
}

/* ───────────────────────── Barra da tabela ───────────────────────── */
// Busca, filtros e corte com a mesma altura, borda, raio e tipo (13px).

type DefFiltro = {
  chave: string;
  icone: ReactNode;
  rotulo: string;
  valor: string;
  emUso: boolean;
  Menu: (p: { c: Ctx; fechar: () => void }) => ReactNode;
  largura: string;
};

function filtrosDe(c: Ctx): DefFiltro[] {
  const { f } = c;
  return [
    {
      chave: "operadora",
      icone: <ListFilter />,
      rotulo: "Operadora",
      valor: f.operadora ? nomeCurto(f.operadora) : "Todas",
      emUso: Boolean(f.operadora),
      Menu: MenuOperadora,
      largura: "w-60 p-0",
    },
    {
      chave: "prazo",
      icone: <Clock />,
      rotulo: "Prazo",
      valor: f.prazo === null ? "Qualquer" : textoPrazo(f.prazo),
      emUso: f.prazo !== null,
      Menu: MenuPrazo,
      largura: "w-60 p-0",
    },
    {
      chave: "corte",
      icone: <SlidersHorizontal />,
      rotulo: "Vale a partir de",
      valor: reais(f.corte),
      emUso: f.corte !== CORTE_PADRAO,
      Menu: MenuCorte,
      largura: "w-80 p-1",
    },
  ];
}

function Filtro({
  d,
  c,
  align = "start",
  children,
}: { d: DefFiltro; c: Ctx; align?: "start" | "end"; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const M = d.Menu;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={align} className={d.largura}>
        <M c={c} fechar={() => setAberto(false)} />
      </PopoverContent>
    </Popover>
  );
}

const alturaItem = "h-8 rounded-md border bg-background text-corpo shadow-xs";

/**
 * Busca no formato do input de pesquisa do ReUI: lupa dentro do campo à esquerda, botão de
 * limpar à direita quando há texto, Esc limpa. O campo é um grupo (o foco contorna o todo).
 */
function CampoBusca({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <div
      className={cn(
        alturaItem,
        "flex min-w-0 items-center gap-2 px-2.5 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 @4xl:max-w-xl @4xl:min-w-64 @4xl:flex-1",
      )}
    >
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        id="busca-glosas"
        type="text"
        inputMode="search"
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          if (valor) mudar("");
          else e.currentTarget.blur();
        }}
        placeholder="Buscar guia, motivo, código ou operadora"
        aria-label="Buscar guia, motivo, código ou operadora"
        className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
      {valor ? (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => mudar("")}
          className="-mr-1 flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <Kbd className="hidden sm:inline-flex" aria-hidden="true">
          /
        </Kbd>
      )}
    </div>
  );
}

/** Busca larga à esquerda; operadora, prazo e corte à direita, com combobox. */
export function BarraGlosas(c: Ctx) {
  const defs = filtrosDe(c);
  const emUso = defs.filter((d) => d.emUso);
  // Container queries: o layout segue a largura da barra, não da janela (a lateral e o
  // painel de revisão mudam o espaço). Estreita: só o valor ("Ipê Saúde ▾"), botões dividem a
  // linha. ≥ 36rem: "Operadora: Ipê Saúde ▾". ≥ 56rem: busca e filtros na mesma linha.
  const botao = (d: DefFiltro) => (
    <Button
      variant="outline"
      aria-label={`${d.rotulo}: ${d.valor}`}
      className={cn(
        alturaItem,
        "min-w-0 flex-auto justify-between gap-1.5 px-2.5 font-normal @xl:flex-none",
        d.emUso && "border-foreground/25",
      )}
    >
      <span className="truncate">
        <span className="hidden text-muted-foreground @xl:inline">{d.rotulo}: </span>
        <span className="font-medium tabular-nums">{d.valor}</span>
      </span>
      <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Button>
  );
  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @4xl:flex-row @4xl:items-center">
        <CampoBusca valor={c.f.busca} mudar={(busca) => c.set({ busca })} />
        <div className="flex min-w-0 flex-wrap items-center gap-2 @xl:flex-nowrap @xl:justify-end @4xl:ml-auto">
          {defs.map((d, i) => (
            <Filtro key={d.chave} d={d} c={c} align={i === defs.length - 1 ? "end" : "start"}>
              {botao(d)}
            </Filtro>
          ))}
          {c.itens.length !== c.ativa.length ? (
            <output className="shrink-0 text-corpo tabular-nums text-muted-foreground">
              {c.itens.length} de {c.ativa.length}
            </output>
          ) : null}
          {emUso.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              aria-label="Limpar filtros"
              className="h-8 shrink-0 px-2 text-muted-foreground"
              onClick={() => c.set({ operadora: null, prazo: null, corte: CORTE_PADRAO })}
            >
              <X aria-hidden="true" />
              <span className="hidden @xl:inline">Limpar</span>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
