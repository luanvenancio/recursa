import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Upload as UploadIcon } from "lucide-react";
import {
  Banknote,
  ChevronsUpDown,
  ListFilter,
  Menu,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "./Upload";
import { type ItemFila, type PagamentoDetalhado, criarCliente } from "./api";
import type { Fila } from "./api";
import { calcularDinheiro } from "./lab/dinheiro";
import { PaginaRevisao } from "./lab/versoes/PaginaRevisao";
import { reais } from "./lab/versoes/comuns";
import { CORTE_PADRAO, agrupar } from "./lab/versoes/regras";
import { Panorama, RESULTADOS } from "./lab/versoes/resultado";
import { Tabela } from "./lab/versoes/tabela";
import { Topo } from "./lab/versoes/topo";
import { rotuloOperadora } from "./modelo-fila";
import { mensagemDeErro } from "./modelos";

/** App principal: visual aprovado no lab (topo C, tabela B, revisão A, resultado A). */
const cliente = criarCliente();

const chip = "h-7 gap-1.5 px-2.5 text-[13px] font-normal";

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
        className={`flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring ${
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

type Vista = "glosas" | "pagamentos" | "revisao" | "upload";

export function App() {
  const [menuAberto, setMenuAberto] = useState(false);
  const [fila, setFila] = useState<Fila | null>(null);
  const [pagamentosReais, setPagamentosReais] = useState<PagamentoDetalhado[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<ItemFila | null>(null);
  const [operadoraId, setOperadoraId] = useState<string | null>(null);
  const [corte, setCorte] = useState(CORTE_PADRAO);
  const [reiniciando, setReiniciando] = useState(false);
  const valoresIniciais = useRef(new Map<string, number>());

  const [vista, setVista] = useState<Vista>(() => {
    const v = new URLSearchParams(window.location.search).get("vista");
    return v === "pagamentos" || v === "revisao" || v === "upload" ? v : "glosas";
  });

  const gravarNaUrl = (chave: string, valor: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set(chave, valor);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  };

  const escolherVista = (v: Vista) => {
    setMenuAberto(false);
    setVista(v);
    gravarNaUrl("vista", v);
  };

  /** Abre uma glosa na página de revisão. */
  const abrir = (i: ItemFila) => {
    setAberto(i);
    gravarNaUrl("glosa", i.itemId);
    escolherVista("revisao");
  };

  const fecharRevisao = () => {
    setMenuAberto(false);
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
  const pagamentos = pagamentosReais;
  const d = useMemo(
    () => (fila ? calcularDinheiro(fila, pagamentos, valoresIniciais.current) : null),
    [fila, pagamentos],
  );
  const itens = ativa.filter((i) => !operadoraId || i.operadoraId === operadoraId);
  // Ordem em que a faturista percorre as glosas: a mesma da tabela (vale recorrer primeiro).
  const { vale: valem, naoCompensa } = agrupar(itens, corte);
  const ordem = [...valem, ...naoCompensa];
  const nomeCurto = (id: string) => rotuloOperadora(id).replace(/^Operadora /, "");

  const Resultado = RESULTADOS.a.Comp;
  const propsResultado = d ? { d, pagamentos, valoresIniciais: valoresIniciais.current } : null;

  const conteudoMenu = (
    <>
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
                ativo={vista === "glosas" || vista === "revisao"}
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
              <Item
                ativo={vista === "upload"}
                onClick={() => escolherVista("upload")}
                icone={<UploadIcon className="size-4" aria-hidden="true" />}
              >
                Upload
              </Item>
            </ul>
          </nav>
          <p className="mt-auto px-2 text-xs text-muted-foreground">
            Dados 100% sintéticos. Envio simulado.
          </p>
    </>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
        <aside className="hidden w-60 shrink-0 flex-col gap-3 border-r border-sidebar-border bg-sidebar p-3 md:flex">
          {conteudoMenu}
        </aside>

        <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="flex w-64 flex-col gap-3 bg-sidebar p-3 md:hidden"
          >
            <SheetTitle className="sr-only">Menu</SheetTitle>
            {conteudoMenu}
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center justify-between border-b px-3 md:px-5">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Button
                variant="ghost"
                size="icon-sm"
                className="md:hidden"
                aria-label="Abrir menu"
                onClick={() => setMenuAberto(true)}
              >
                <Menu />
              </Button>
              {vista === "upload" ? (
                <UploadIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : vista === "pagamentos" ? (
                <Banknote className="size-4 text-muted-foreground" aria-hidden="true" />
              ) : (
                <Receipt className="size-4 text-muted-foreground" aria-hidden="true" />
              )}
              {vista === "pagamentos" ? "Pagamentos" : vista === "upload" ? "Upload" : "Glosas"}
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
              simularDivergencia={false}
              onAbrir={abrir}
              onVoltar={fecharRevisao}
              onRespondido={() => void carregar()}
            />
          ) : (
            <ScrollArea className="min-h-0 flex-1">
              <div className="mx-auto max-w-6xl space-y-6 px-5 py-6">
                {erro ? (
                  <p
                    role="alert"
                    className="rounded-lg bg-destructive/10 p-3 text-[13px] text-destructive"
                  >
                    {erro}
                  </p>
                ) : null}

                {vista === "upload" ? (
                  <Upload cliente={cliente} />
                ) : d && propsResultado ? (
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
                                <p className="text-[13px] font-medium">Onde fica o corte</p>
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
                  <output className="block text-[13px] text-muted-foreground">
                    Carregando as glosas…
                  </output>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
