import { IconTile } from "@/components/reui/icon-tile";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Clock, Search, Upload, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import type { ItemFila } from "./api";
import { motivoDe } from "./lab/motivos";
import { reais } from "./lab/versoes/comuns";
import { JANELA_URGENTE_DIAS, urgentes } from "./lab/versoes/regras";
import { LogoOperadora, OperadoraRotulo, nomeOperadora } from "./operadoras";

/**
 * Topo de /glosas: a linha de urgência (glosas que valem e vencem logo), que some quando não há;
 * e a busca da tabela, onde moram texto e filtros. Os filtros moram na URL (rotas.tsx).
 */

export type Filtros = {
  operadora: string | null;
  busca: string;
  /** Só as que vencem em até N dias; null = qualquer prazo. */
  prazo: number | null;
  /** Código do motivo da glosa; null = todos. */
  motivo: string | null;
  /** Só as glosas do lote recém-importado (`lote`). */
  novas: boolean;
  /** Retorno esperado mínimo. Regra da clínica, fixa (CORTE_PADRAO): não é filtro da tela. */
  corte: number;
};

type Ctx = {
  ativa: ItemFila[];
  itens: ItemFila[];
  operadoras: string[];
  /** Lote recém-importado, quando há (habilita "só as do lote"). */
  lote: string | null;
  f: Filtros;
  set: (p: Partial<Filtros>) => void;
  abrir: (i: ItemFila) => void;
  importar: () => void;
};
export type PropsTopoGlosas = Ctx;

/* ───────────────────────── Topo: a urgência, e só quando há ───────────────────────── */
// O topo responde "tem alguma glosa que não pode esperar a ordem normal?". A tabela segue o
// score, que não olha o prazo; os totais moram no rodapé dela. Sem urgência, o topo some.

const quando = (d: number) => (d === 0 ? "hoje" : `em ${d} ${d === 1 ? "dia" : "dias"}`);

export function TopoGlosas(c: Ctx) {
  const u = urgentes(c.ativa, c.f.corte);
  const navigate = useNavigate();
  return (
    <>
      <h1 className="text-lg font-semibold tracking-tight">Glosas</h1>
      {u ? (
        // A linha inteira é o verbo: liga o filtro de prazo e abre a primeira, então a revisão
        // segue nas urgentes ("1 de N") em vez de voltar à fila toda.
        <button
          type="button"
          onClick={() =>
            void navigate({
              to: "/glosas/$itemId",
              params: { itemId: u.primeira.itemId },
              search: (s) => ({ ...s, prazo: JANELA_URGENTE_DIAS }),
            })
          }
          className="group flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <IconTile size="xs" variant="elevated">
            <Clock aria-hidden="true" />
          </IconTile>
          {/* O valor é o que se lê primeiro; o prazo da mais próxima é o detalhe, em cinza. */}
          <span className="min-w-0 flex-1 text-corpo">
            <span className="font-semibold tabular-nums">{reais(u.valor)}</span> vencem em até{" "}
            {JANELA_URGENTE_DIAS} dias
            <span className="text-muted-foreground">, a mais próxima {quando(u.dias)}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-corpo font-medium">
            Recorrer as urgentes
            <ChevronRight
              className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </span>
        </button>
      ) : null}
    </>
  );
}

/* ───────────────────────── Busca: texto e filtros num campo só ───────────────────────── */
// O que a faturista ajusta a cada visita (texto, lote novo, prazo, operadora, motivo) mora aqui.
// O texto busca guia, motivo e código; as sugestões viram etiquetas dentro do campo. O corte é
// regra da clínica e não é filtro: aparece na faixa da tabela, onde o cinza começa.

/** Quantas sugestões cada grupo mostra com o campo vazio; o resto aparece digitando. */
const POR_GRUPO = 5;
const AJUDA = "Buscar guia, motivo, código ou operadora";
const AJUDA_CURTA = "Buscar guia, motivo ou código";

export const textoPrazo = (dias: number) => `Vencem em até ${dias} dias`;

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const casa = (q: string, ...campos: string[]) => !q || campos.some((t) => semAcento(t).includes(q));

/** Valor em aberto por chave (operadora, motivo), do maior para o menor, na fila inteira. */
function porValor(itens: readonly ItemFila[], chave: (i: ItemFila) => string) {
  const somas = new Map<string, number>();
  for (const i of itens) somas.set(chave(i), (somas.get(chave(i)) ?? 0) + i.valorGlosado);
  return [...somas].map(([id, valor]) => ({ id, valor })).sort((a, b) => b.valor - a.valor);
}

type Grupo = "texto" | "lote" | "prazo" | "operadora" | "motivo";
const TITULO: Record<Exclude<Grupo, "texto">, string> = {
  lote: "Lote",
  prazo: "Prazo",
  operadora: "Operadoras",
  motivo: "Motivos",
};
type Sugestao = {
  chave: string;
  grupo: Grupo;
  rotulo: ReactNode;
  valor?: number;
  aplicar: () => void;
};
type Etiqueta = { chave: string; nome: string; conteudo: ReactNode; remover: () => void };

/** Etiqueta de um filtro ligado, dentro do campo. Sem cor: estado não é urgência. */
function EtiquetaFiltro({ e }: { e: Etiqueta }) {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-muted pr-0.5 pl-2 text-corpo font-medium">
      <span className="flex max-w-44 min-w-0 items-center gap-1.5">{e.conteudo}</span>
      <button
        type="button"
        aria-label={`Remover filtro: ${e.nome}`}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={e.remover}
        className="flex size-5 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </span>
  );
}

/**
 * Busca de /glosas. Com texto, a primeira sugestão é "Buscar “…”" e Enter mantém o texto: uma
 * etiqueta só entra se a pessoa descer até ela. Escolher uma etiqueta apaga o texto que serviu
 * para achá-la. Backspace no campo vazio tira a última etiqueta; o × limpa tudo.
 */
export function BuscaGlosas(c: Ctx) {
  const { f, set } = c;
  // O texto do motivo vem da API em cada glosa; a busca só tem o código, então lê de uma delas.
  const motivo = (codigo: string) =>
    motivoDe(c.ativa.find((i) => i.codigoGlosa === codigo) ?? { codigoGlosa: codigo });
  const [aberto, setAberto] = useState(false);
  const [foco, setFoco] = useState(-1);
  const entrada = useRef<HTMLInputElement>(null);
  const texto = f.busca.trim();
  const q = semAcento(texto);

  const etiquetar = (p: Partial<Filtros>) => {
    set({ ...p, ...(texto ? { busca: "" } : {}) });
    setAberto(false);
    setFoco(-1);
    entrada.current?.focus();
  };

  const temUrgente = c.ativa.some((i) => i.diasRestantes <= JANELA_URGENTE_DIAS);
  const sugestoes: Sugestao[] = [
    ...(texto
      ? [
          {
            chave: "texto",
            grupo: "texto" as const,
            rotulo: (
              <span className="truncate">
                Buscar <span className="font-medium">“{texto}”</span>
                <span className="text-muted-foreground"> em guia, motivo e código</span>
              </span>
            ),
            aplicar: () => setAberto(false),
          },
        ]
      : []),
    ...(c.lote && !f.novas && casa(q, "lote novas importado recem")
      ? [
          {
            chave: "lote",
            grupo: "lote" as const,
            rotulo: "Só as do lote recém-importado",
            aplicar: () => etiquetar({ novas: true }),
          },
        ]
      : []),
    ...(f.prazo === null &&
    temUrgente &&
    casa(q, `${textoPrazo(JANELA_URGENTE_DIAS)} prazo urgentes`)
      ? [
          {
            chave: "prazo",
            grupo: "prazo" as const,
            rotulo: textoPrazo(JANELA_URGENTE_DIAS),
            aplicar: () => etiquetar({ prazo: JANELA_URGENTE_DIAS }),
          },
        ]
      : []),
    ...porValor(c.ativa, (i) => i.operadoraId)
      .filter((o) => o.id !== f.operadora && casa(q, nomeOperadora(o.id)))
      .slice(0, POR_GRUPO)
      .map((o) => ({
        chave: `operadora:${o.id}`,
        grupo: "operadora" as const,
        rotulo: <OperadoraRotulo id={o.id} />,
        valor: o.valor,
        aplicar: () => etiquetar({ operadora: o.id }),
      })),
    ...porValor(c.ativa, (i) => i.codigoGlosa)
      .filter((m) => m.id !== f.motivo && casa(q, motivo(m.id), m.id))
      .slice(0, POR_GRUPO)
      .map((m) => ({
        chave: `motivo:${m.id}`,
        grupo: "motivo" as const,
        rotulo: (
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate">{motivo(m.id)}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{m.id}</span>
          </span>
        ),
        valor: m.valor,
        aplicar: () => etiquetar({ motivo: m.id }),
      })),
  ];
  // Só o "Buscar …" não vale uma lista: o texto já está filtrando a tabela.
  const mostrar = aberto && sugestoes.some((s) => s.grupo !== "texto");

  const etiquetas: Etiqueta[] = [
    ...(c.lote && f.novas
      ? [
          {
            chave: "lote",
            nome: "Lote recém-importado",
            conteudo: "Lote recém-importado",
            remover: () => set({ novas: false }),
          },
        ]
      : []),
    ...(f.prazo !== null
      ? [
          {
            chave: "prazo",
            nome: textoPrazo(f.prazo),
            conteudo: textoPrazo(f.prazo),
            remover: () => set({ prazo: null }),
          },
        ]
      : []),
    ...(f.operadora
      ? [
          {
            chave: "operadora",
            nome: nomeOperadora(f.operadora),
            conteudo: (
              <>
                <LogoOperadora id={f.operadora} className="size-3.5" />
                <span className="truncate">{nomeOperadora(f.operadora)}</span>
              </>
            ),
            remover: () => set({ operadora: null }),
          },
        ]
      : []),
    ...(f.motivo
      ? [
          {
            chave: "motivo",
            nome: motivo(f.motivo),
            conteudo: <span className="truncate">{motivo(f.motivo)}</span>,
            remover: () => set({ motivo: null }),
          },
        ]
      : []),
  ];

  const limparTudo = () => {
    set({ busca: "", operadora: null, prazo: null, motivo: null, novas: false });
    entrada.current?.focus();
  };

  const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (mostrar) setAberto(false);
      else if (f.busca) set({ busca: "" });
      else e.currentTarget.blur();
    } else if (e.key === "Backspace" && !f.busca && etiquetas.length > 0) {
      etiquetas.at(-1)?.remover();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setAberto(true);
      setFoco((i) => Math.min(i + 1, sugestoes.length - 1));
    } else if (mostrar && e.key === "ArrowUp") {
      e.preventDefault();
      setFoco((i) => Math.max(i - 1, 0));
    } else if (mostrar && e.key === "Enter" && foco >= 0) {
      e.preventDefault();
      sugestoes[foco]?.aplicar();
    }
  };

  let grupoAnterior: Grupo | null = null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="relative min-w-0 flex-1">
        <div className="flex h-8 min-w-0 items-center gap-1.5 rounded-md border bg-background px-2.5 text-corpo shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          {etiquetas.map((e) => (
            <EtiquetaFiltro key={e.chave} e={e} />
          ))}
          <input
            ref={entrada}
            id="busca-glosas"
            type="text"
            inputMode="search"
            role="combobox"
            aria-expanded={mostrar}
            aria-controls="sugestoes-busca"
            aria-activedescendant={mostrar && foco >= 0 ? `sugestao-${foco}` : undefined}
            value={f.busca}
            onChange={(e) => {
              set({ busca: e.target.value });
              // Com texto, o primeiro da lista é "Buscar …": Enter mantém o que foi digitado.
              setFoco(e.target.value.trim() ? 0 : -1);
              setAberto(true);
            }}
            onFocus={() => setAberto(true)}
            onBlur={() => {
              setAberto(false);
              setFoco(-1);
            }}
            onKeyDown={tecla}
            // Com etiquetas sobra pouco espaço: o texto de ajuda encurta, e some com três ou mais.
            placeholder={etiquetas.length === 0 ? AJUDA : etiquetas.length < 3 ? AJUDA_CURTA : ""}
            aria-label="Buscar e filtrar glosas"
            className="h-full min-w-24 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
          {texto || etiquetas.length > 0 ? (
            <button
              type="button"
              aria-label="Limpar busca e filtros"
              title="Limpar busca e filtros"
              onMouseDown={(e) => e.preventDefault()}
              onClick={limparTudo}
              className="-mr-1 flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : (
            <Kbd className="hidden sm:inline-flex" aria-hidden="true">
              /
            </Kbd>
          )}
        </div>
        {mostrar ? (
          <div
            id="sugestoes-busca"
            // biome-ignore lint/a11y/useSemanticElements: lista de sugestões de um combobox de texto
            role="listbox"
            tabIndex={-1}
            aria-label="Sugestões"
            className="absolute top-full right-0 left-0 z-30 mt-1 max-h-96 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {sugestoes.map((s, i) => {
              const titulo =
                s.grupo !== "texto" && s.grupo !== grupoAnterior ? TITULO[s.grupo] : null;
              grupoAnterior = s.grupo;
              return (
                <div key={s.chave}>
                  {titulo ? (
                    <p className="px-2 pt-2 pb-1 text-xs text-muted-foreground">{titulo}</p>
                  ) : null}
                  <div
                    id={`sugestao-${i}`}
                    // biome-ignore lint/a11y/useSemanticElements: opção da lista de sugestões acima
                    role="option"
                    tabIndex={-1}
                    aria-selected={i === foco}
                    onMouseEnter={() => setFoco(i)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      s.aplicar();
                    }}
                    className={cn(
                      "flex h-8 cursor-default items-center gap-2 rounded-sm px-2 text-corpo",
                      i === foco && "bg-muted",
                    )}
                  >
                    {s.grupo === "texto" ? (
                      <Search
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="flex min-w-0 flex-1">{s.rotulo}</span>
                    {s.valor !== undefined ? (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {reais(s.valor)}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      {c.ativa.length > 0 ? (
        <Button
          size="sm"
          className="h-9 shrink-0 gap-1.5 rounded-md px-3 has-data-[icon=inline-start]:pl-2.5 sm:h-8"
          onClick={c.importar}
        >
          <Upload data-icon="inline-start" aria-hidden="true" />
          Importar lote
        </Button>
      ) : null}
    </div>
  );
}
