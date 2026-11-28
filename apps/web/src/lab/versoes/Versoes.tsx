import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Banknote,
  ChevronsUpDown,
  CircleHelp,
  FlaskConical,
  ListFilter,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type ItemFila, type PagamentoDetalhado, criarCliente } from "../../api";
import type { Fila } from "../../api";
import { rotuloOperadora } from "../../modelo-fila";
import { mensagemDeErro } from "../../modelos";
import { calcularDinheiro } from "../dinheiro";
import { PaginaRevisao } from "./PaginaRevisao";
import { NOMES_APROVAR } from "./aprovar-variantes";
import { reais } from "./comuns";
import { CORTE_PADRAO, agrupar } from "./regras";
import { Panorama, RESULTADOS } from "./resultado";
import { Tabela } from "./tabela";
import { Topo } from "./topo";

/**
 * PROTÓTIPO DESCARTÁVEL (rota /lab/versoes). Mesa para comparar versões das partes da tela da
 * faturista (docs/research/problema-foco.md), no estilo do Attio. O topo (versão C) e a
 * tabela (versão B) já foram aprovados e são fixos. A revisão (versão A) também está decidida; fica em aberto o resultado; a
 * escolha de cada um fica na URL (?resultado=b), para guardar e comparar.
 */
const cliente = criarCliente();

type Chave = "resultado" | "aprovar";
type Letra = "a" | "b" | "c" | "d" | "e";

const PARTES: Record<Chave, { titulo: string; pergunta: string; nomes: Record<Letra, string> }> = {
  resultado: {
    titulo: "Resultado",
    pergunta:
      "Quem aprova a compra entende em 5 segundos quanto voltou, quanto custou e quanto fica?",
    nomes: { a: RESULTADOS.a.nome, b: RESULTADOS.b.nome, c: RESULTADOS.c.nome, d: "", e: "" },
  },
  aprovar: {
    titulo: "Aprovar",
    pergunta: "Na 30ª glosa do dia, bato o olho e sei se posso aprovar e o que falta?",
    nomes: NOMES_APROVAR,
  },
};
const LETRAS_DE: Record<Chave, Letra[]> = {
  resultado: ["a", "b", "c"],
  aprovar: ["a", "b", "c", "d", "e"],
};

const CHAVES = Object.keys(PARTES) as Chave[];

function lerEscolha(chave: Chave): Letra {
  const v = new URLSearchParams(window.location.search).get(chave);
  return v === "b" || v === "c" || ((v === "d" || v === "e") && chave === "aprovar") ? v : "a";
}

/** Pagamentos de exemplo para avaliar "Resultado" sem precisar enviar recursos. */
function pagamentosExemplo(operadoras: string[]): PagamentoDetalhado[] {
  const op = (n: number) => operadoras[n % Math.max(1, operadoras.length)] ?? null;
  const base = { taxaExito: 0.2, resultado: "pago" as const };
  return [
    {
      ...base,
      recursoId: "ex-1",
      itemId: null,
      operadoraId: op(0),
      valorPago: 420_000,
      taxaRegistrada: 84_000,
    },
    {
      ...base,
      recursoId: "ex-2",
      itemId: null,
      operadoraId: op(1),
      valorPago: 185_000,
      taxaRegistrada: 37_000,
    },
    {
      ...base,
      recursoId: "ex-3",
      itemId: null,
      operadoraId: op(0),
      valorPago: 0,
      taxaRegistrada: 0,
      resultado: "negado",
    },
  ];
}

const chip = "h-7 gap-1.5 px-2.5 text-corpo font-normal";

function Item({
  icone,
  children,
  ativo,
  onClick,
}: { icone: ReactNode; children: ReactNode; ativo: boolean; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-current={ativo ? "page" : undefined}
        onClick={onClick}
        className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-corpo outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          ativo
            ? "bg-sidebar-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60"
        }`}
      >
        {icone}
        {children}
      </button>
    </li>
  );
}

type Vista = "glosas" | "pagamentos" | "revisao";

export function Versoes() {
  const [escolha, setEscolha] = useState<Record<Chave, Letra>>(() => ({
    resultado: lerEscolha("resultado"),
    aprovar: lerEscolha("aprovar"),
  }));
  const [fila, setFila] = useState<Fila | null>(null);
  const [pagamentosReais, setPagamentosReais] = useState<PagamentoDetalhado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ItemFila | null>(null);
  const [operadoraId, setOperadoraId] = useState<string | null>(null);
  const [corte, setCorte] = useState(CORTE_PADRAO);
  // Ligado por padrão: sem respostas, as três versões de "Resultado" mostram o mesmo aviso vazio.
  const [exemplo, setExemplo] = useState(true);
  const [divergenciaSimulada, setDivergenciaSimulada] = useState(false);
  const [reiniciando, setReiniciando] = useState(false);
  const valoresIniciais = useRef(new Map<string, number>());

  const [vista, setVista] = useState<Vista>(() => {
    const v = new URLSearchParams(window.location.search).get("vista");
    return v === "pagamentos" || v === "revisao" ? v : "glosas";
  });

  const gravarNaUrl = (chave: string, valor: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set(chave, valor);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  };

  const escolherVista = (v: Vista) => {
    setVista(v);
    gravarNaUrl("vista", v);
  };

  /** Trocar a versão leva à tela onde ela aparece: Resultado vive em Pagamentos. */
  const escolher = (chave: Chave, letra: Letra) => {
    setEscolha((e) => ({ ...e, [chave]: letra }));
    gravarNaUrl(chave, letra);
    if (chave === "resultado") escolherVista("pagamentos");
    else if (!aberto && ordem[0]) abrir(ordem[0]);
  };

  /** Abre uma glosa na página de revisão. */
  const abrir = (i: ItemFila) => {
    setAberto(i);
    gravarNaUrl("glosa", i.itemId);
    escolherVista("revisao");
  };

  const fecharRevisao = () => {
    setAberto(null);
    escolherVista("glosas");
  };

  const carregar = useCallback(async () => {
    const [f, p] = await Promise.all([cliente.fila(), cliente.pagamentos()]);
    if (!f.ok) return setErro(mensagemDeErro(f.erro));
    if (!p.ok) return setErro(mensagemDeErro(p.erro));
    for (const i of [...f.dados.ativa, ...f.dados.expirados]) {
      if (!valoresIniciais.current.has(i.itemId))
        valoresIniciais.current.set(i.itemId, i.valorGlosado);
    }
    setErro(null);
    setFila(f.dados);
    setPagamentosReais(p.dados.pagamentos);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  // Recarregou a página em cima de uma revisão: reabre a glosa que está na URL.
  // biome-ignore lint/correctness/useExhaustiveDependencies: só roda quando a fila chega
  useEffect(() => {
    if (!fila || vista !== "revisao" || aberto) return;
    const id = new URLSearchParams(window.location.search).get("glosa");
    const achada = fila.ativa.find((i) => i.itemId === id);
    if (achada) setAberto(achada);
    else escolherVista("glosas");
  }, [fila]);

  async function reiniciar() {
    setReiniciando(true);
    const r = await cliente.reiniciarDemo();
    setReiniciando(false);
    if (!r.ok) return setErro(mensagemDeErro(r.erro));
    valoresIniciais.current.clear();
    setAberto(null);
    setOperadoraId(null);
    await carregar();
  }

  const ativa = fila?.ativa ?? [];
  const operadoras = useMemo(() => [...new Set(ativa.map((i) => i.operadoraId))], [ativa]);
  const pagamentos = useMemo(
    () => (exemplo ? [...pagamentosReais, ...pagamentosExemplo(operadoras)] : pagamentosReais),
    [exemplo, pagamentosReais, operadoras],
  );
  const d = useMemo(
    () => (fila ? calcularDinheiro(fila, pagamentos, valoresIniciais.current) : null),
    [fila, pagamentos],
  );
  const itens = ativa.filter((i) => !operadoraId || i.operadoraId === operadoraId);
  // Ordem em que a faturista percorre as glosas: a mesma da tabela (vale recorrer primeiro).
  const { vale: valem, naoCompensa } = agrupar(itens, corte);
  const ordem = [...valem, ...naoCompensa];
  const nomeCurto = (id: string) => rotuloOperadora(id).replace(/^Operadora /, "");

  const res =
    RESULTADOS[escolha.resultado === "d" || escolha.resultado === "e" ? "a" : escolha.resultado];
  const Resultado = res.Comp;
  const propsResultado = d ? { d, pagamentos, valoresIniciais: valoresIniciais.current } : null;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-screen bg-background text-foreground">
        <aside className="hidden w-60 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-3 md:flex">
          <div className="flex items-center gap-2 px-1.5 py-1 text-sm font-semibold">
            <span
              aria-hidden="true"
              className="flex size-6 items-center justify-center rounded-md bg-primary text-xs text-primary-foreground"
            >
              R
            </span>
            Recursa
            <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
          </div>
          <nav aria-label="Principal">
            <ul className="space-y-0.5">
              <Item
                ativo={vista !== "pagamentos"}
                onClick={fecharRevisao}
                icone={<Receipt className="size-4" aria-hidden="true" />}
              >
                Glosas
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                  {ativa.length}
                </span>
              </Item>
              <Item
                ativo={vista === "pagamentos"}
                onClick={() => escolherVista("pagamentos")}
                icone={<Banknote className="size-4" aria-hidden="true" />}
              >
                Pagamentos
              </Item>
            </ul>
          </nav>
          <p className="mt-auto px-2 text-xs text-muted-foreground">
            Dados 100% sintéticos. Envio simulado.
          </p>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center justify-between border-b px-5">
            <span className="flex items-center gap-2 text-sm font-medium">
              {vista === "pagamentos" ? (
                <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
              {vista === "pagamentos" ? "Pagamentos" : "Glosas"}
              {vista === "revisao" ? (
                <span className="font-normal text-muted-foreground">/ Revisão</span>
              ) : null}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={() => void reiniciar()}
              disabled={reiniciando}
            >
              <RotateCcw data-icon="inline-start" />
              {reiniciando ? "Reiniciando…" : "Reiniciar demo"}
            </Button>
          </header>

          {vista === "revisao" && aberto ? (
            <PaginaRevisao
              item={aberto}
              cliente={cliente}
              fila={ordem}
              simularDivergencia={divergenciaSimulada}
              onAbrir={abrir}
              onVoltar={fecharRevisao}
              onRespondido={() => void carregar()}
              aprovar={escolha.aprovar}
            />
          ) : (
            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto max-w-6xl space-y-6 px-5 py-6 pb-28">
                {erro ? (
                  <p
                    role="alert"
                    className="rounded-lg bg-destructive/10 p-3 text-corpo text-destructive"
                  >
                    {erro}
                  </p>
                ) : null}

                {d && propsResultado ? (
                  <>
                    {vista === "pagamentos" ? (
                      <section aria-label="Resultado para a clínica" className="space-y-6">
                        <Panorama d={d} />
                        <Resultado {...propsResultado} />
                      </section>
                    ) : (
                      <>
                        <Topo d={d} ativa={ativa} onAbrir={abrir} />

                        <section aria-label="Glosas para recorrer" className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button variant="outline" className={chip}>
                                  <ListFilter className="size-3.5" aria-hidden="true" />
                                  Operadora: {operadoraId ? nomeCurto(operadoraId) : "todas"}
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent align="start" className="w-56 p-2">
                                <ToggleGroup
                                  type="single"
                                  orientation="vertical"
                                  value={operadoraId ?? "todas"}
                                  onValueChange={(v) =>
                                    v && setOperadoraId(v === "todas" ? null : v)
                                  }
                                  className="w-full flex-col items-stretch"
                                >
                                  <ToggleGroupItem value="todas" className="justify-start">
                                    Todas
                                  </ToggleGroupItem>
                                  {operadoras.map((id) => (
                                    <ToggleGroupItem key={id} value={id} className="justify-start">
                                      {nomeCurto(id)}
                                    </ToggleGroupItem>
                                  ))}
                                </ToggleGroup>
                              </PopoverContent>
                            </Popover>

                            <Popover>
                              <PopoverTrigger asChild>
                                <Button variant="outline" className={chip}>
                                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                                  Retorno esperado ≥ {reais(corte)}
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent align="start" className="w-72 space-y-3 p-3">
                                <p className="text-corpo font-medium">Onde fica o corte</p>
                                <p className="text-xs text-muted-foreground">
                                  Glosas com retorno esperado (valor × chance) abaixo disso vão para
                                  “Não compensa”. O limite é um palpite nosso, sem dado brasileiro
                                  por trás.
                                </p>
                                <Slider
                                  value={[corte]}
                                  min={0}
                                  max={30_000}
                                  step={1000}
                                  aria-label="Corte do retorno esperado"
                                  onValueChange={(v) => setCorte(v[0] ?? corte)}
                                />
                                <p className="text-xs tabular-nums text-muted-foreground">
                                  Hoje: {reais(corte)}
                                </p>
                              </PopoverContent>
                            </Popover>
                          </div>

                          <Tabela
                            itens={itens}
                            corte={corte}
                            onAbrir={abrir}
                            abertoId={aberto?.itemId ?? null}
                          />
                        </section>
                      </>
                    )}
                  </>
                ) : erro ? null : (
                  <output className="block text-corpo text-muted-foreground">
                    Carregando as glosas…
                  </output>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="fixed bottom-4 left-1/2 z-40 md:left-[calc(50%+7.5rem)] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 overflow-x-auto rounded-xl border bg-background/95 px-3 py-2 shadow-lg backdrop-blur">
          {CHAVES.map((chave) => (
            <div key={chave} className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">{PARTES[chave].titulo}</span>
              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                value={escolha[chave]}
                onValueChange={(v) => v && escolher(chave, v as Letra)}
              >
                {LETRAS_DE[chave].map((l) => (
                  <ToggleGroupItem
                    key={l}
                    value={l}
                    aria-label={`${PARTES[chave].titulo} ${l.toUpperCase()}: ${PARTES[chave].nomes[l]}`}
                    title={PARTES[chave].nomes[l]}
                  >
                    {l.toUpperCase()}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ))}
          <Separator orientation="vertical" className="h-5" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Perguntas de design">
                <CircleHelp />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-80 space-y-2 p-3">
              <p className="text-corpo font-medium">O que cada parte deve responder</p>
              {CHAVES.map((chave) => (
                <p key={chave} className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{PARTES[chave].titulo}:</span>{" "}
                  {PARTES[chave].pergunta}
                </p>
              ))}
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Dados de exemplo">
                <FlaskConical />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-64 space-y-3 p-3">
              <div className="flex items-center justify-between gap-3 text-corpo">
                <label htmlFor="sw-exemplo">Resultados de exemplo</label>
                <Switch id="sw-exemplo" checked={exemplo} onCheckedChange={setExemplo} />
              </div>
              <div className="flex items-center justify-between gap-3 text-corpo">
                <label htmlFor="sw-diverg">Simular erro na guia (campo ausente)</label>
                <Switch
                  id="sw-diverg"
                  checked={divergenciaSimulada}
                  onCheckedChange={setDivergenciaSimulada}
                />
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </TooltipProvider>
  );
}
