import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  redirect,
  retainSearchParams,
  stripSearchParams,
} from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import { z } from "zod";
import type { Cliente, Fila } from "./api";
import type { PaginaRevisao } from "./lab/versoes/PaginaRevisao";
import { CORTE_PADRAO } from "./lab/versoes/regras";
import type { CacheRecursos } from "./recursos-cache";
import { ForaDaFila, Shell, TelaFila, TelaPagamentos, TelaRevisao } from "./telas";
import { tiposDaTransicao } from "./transicao";

/**
 * Rotas do app. O que identifica uma coisa vai no caminho (`/glosas/:itemId`); o que só
 * ajusta a visão vai na busca (`?operadora=...&corte=...`), validado aqui. Os filtros moram
 * em `/glosas` e valem para a revisão também: a ordem da fila (e o "3 de 12") é a mesma,
 * e um link copiado abre exatamente a mesma visão.
 */
export type ContextoRotas = {
  cache: CacheRecursos;
  /** A fila como está agora (null até a primeira leitura). */
  fila: () => Fila | null;
  /** Protótipo (/lab): painel de documentos na revisão. */
  lateral: ComponentProps<typeof PaginaRevisao>["lateral"];
  /** Protótipo (/lab): troca o conteúdo do painel "Importar lote" (variantes em comparação). */
  importar?: ((p: PropsImportar) => ReactNode) | undefined;
  /** Protótipo (/lab/telas): telas Lotes e Qualidade (variantes em comparação). */
  paginas?: PaginasLab | undefined;
};

export type PaginasLab = { lotes: () => ReactNode; qualidade: () => ReactNode };

/** O que o conteúdo do painel "Importar lote" recebe de quem o abre. */
export type PropsImportar = {
  cliente: Cliente;
  onAceito: (lote: { id: string; semCorrespondencia: number }) => void | Promise<void>;
  onVerLote: (loteId: string) => void;
};

const raiz = createRootRouteWithContext<ContextoRotas>()({
  component: Outlet,
});

const app = createRoute({ getParentRoute: () => raiz, id: "_app", component: Shell });

const inicio = createRoute({
  getParentRoute: () => app,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/glosas", replace: true });
  },
});

/** Valores fora do esperado viram "sem filtro", em vez de quebrar a tela. */
export const buscaGlosas = z.object({
  operadora: z.string().min(1).optional().catch(undefined),
  corte: z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
  /** Busca por guia, código da glosa ou operadora. */
  // `?busca=1801` chega como número (a URL é lida como JSON): volta a ser texto.
  busca: z.coerce.string().min(1).max(100).optional().catch(undefined),
  /** Só as glosas que vencem em até N dias. */
  prazo: z.coerce.number().int().min(0).max(365).optional().catch(undefined),
  /** Painel "Importar lote" aberto. Importar é uma ação dentro de Glosas, não um lugar. */
  importar: z.coerce.boolean().optional().catch(undefined),
  /** Lote recém-importado: aviso com o que ele trouxe e linhas marcadas na tabela. */
  lote: z.string().min(1).optional().catch(undefined),
  /** Linhas do demonstrativo desse lote sem guia correspondente. */
  sem: z.coerce.number().int().min(0).optional().catch(undefined),
});

const glosas = createRoute({
  getParentRoute: () => app,
  path: "glosas",
  validateSearch: (busca: Record<string, unknown>) => buscaGlosas.parse(busca),
  search: {
    middlewares: [
      // Filtros acompanham a faturista entre a fila e a revisão sem cada link repassá-los.
      retainSearchParams(["operadora", "corte", "busca", "prazo"]),
      // O corte padrão não suja a URL.
      stripSearchParams({ corte: CORTE_PADRAO }),
    ],
  },
});

const fila = createRoute({ getParentRoute: () => glosas, path: "/", component: TelaFila });

const revisao = createRoute({
  getParentRoute: () => glosas,
  path: "$itemId",
  // Não segura a troca de tela: a revisão aparece na hora e o cache entrega o recurso.
  // - navegação de verdade: abre (ou gera) o recurso;
  // - preload (hover no link da glosa): só lê. Passar o mouse não chama o LLM.
  // Glosa fora da fila ativa vira "não encontrada" sem gastar uma geração. Num link aberto
  // direto (fila ainda não lida), a tela confere a fila e a revisão abre o recurso depois.
  loader: ({ context, params, preload }) => {
    const fila = context.fila();
    if (fila && !fila.ativa.some((i) => i.itemId === params.itemId)) throw notFound();
    if (preload || !fila) void context.cache.aquecer();
    else void context.cache.abrir(params.itemId);
  },
  notFoundComponent: ForaDaFila,
  component: TelaRevisao,
});

const pagamentos = createRoute({
  getParentRoute: () => app,
  path: "pagamentos",
  component: TelaPagamentos,
});

/** Endereço antigo da tela de Upload: hoje é o painel "Importar lote" da fila. */
const upload = createRoute({
  getParentRoute: () => app,
  path: "upload",
  beforeLoad: () => {
    throw redirect({ to: "/glosas", search: { importar: true }, replace: true });
  },
});

/** Só existem no protótipo (/lab/telas); fora dele voltam para a fila. */
const lotes = createRoute({
  getParentRoute: () => app,
  path: "lotes",
  beforeLoad: ({ context }) => {
    if (!context.paginas) throw redirect({ to: "/glosas", replace: true });
  },
  component: () => lotes.useRouteContext().paginas?.lotes() ?? null,
});
const qualidade = createRoute({
  getParentRoute: () => app,
  path: "qualidade",
  beforeLoad: ({ context }) => {
    if (!context.paginas) throw redirect({ to: "/glosas", replace: true });
  },
  component: () => qualidade.useRouteContext().paginas?.qualidade() ?? null,
});

const arvore = raiz.addChildren([
  app.addChildren([
    inicio,
    glosas.addChildren([fila, revisao]),
    pagamentos,
    lotes,
    qualidade,
    upload,
  ]),
]);

export function criarRouter(contexto: ContextoRotas, basepath = "/") {
  return createRouter({
    routeTree: arvore,
    basepath,
    context: contexto,
    defaultViewTransition: { types: tiposDaTransicao },
    defaultPreload: "intent",
    // Revisão e pagamentos leem o que já está em memória: o preload no hover é barato.
    defaultPreloadDelay: 80,
    defaultNotFoundComponent: () => {
      throw redirect({ to: "/glosas" });
    },
    // Volta à fila na mesma rolagem (o elemento que rola é marcado em telas.tsx).
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof criarRouter>;
  }
}
