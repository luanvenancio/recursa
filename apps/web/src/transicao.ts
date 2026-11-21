/**
 * Quando a troca de tela anima. Regra: a faturista faz isto dezenas de vezes por dia, então
 * a animação é só um fade curto com um leve blur (index.css), e some onde atrapalha:
 * - ação de teclado (J/K, Enter, Esc, ⌘↵) nunca anima: tem que ser instantânea;
 * - de uma glosa para outra (navegar na lista) não anima;
 * - mudança só de busca (filtro, corte) não anima: a tela é a mesma.
 * Anima o que é troca de lugar pelo mouse: abrir uma glosa, voltar à fila, trocar de seção.
 */

const REVISAO = /\/glosas\/[^/]+\/?$/;

/** Janela em que uma navegação conta como vinda do teclado. */
const JANELA_TECLADO_MS = 150;
let tecladoEm = Number.NEGATIVE_INFINITY;

/** Os atalhos de teclado avisam aqui antes de agir. */
export function marcarTeclado(agora: number = performance.now()) {
  tecladoEm = agora;
}

export function tiposDaTransicao(
  info: {
    fromLocation?: { pathname: string } | undefined;
    toLocation: { pathname: string };
    pathChanged: boolean;
  },
  agora: number = performance.now(),
): string[] | false {
  if (!info.pathChanged) return false;
  const de = info.fromLocation?.pathname;
  // Primeira carga não anima (nada a transicionar). Aba oculta também não: o navegador
  // aborta a transição ("Document hidden") e a troca de tela pode não acontecer.
  if (de === undefined) return false;
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return false;
  if (agora - tecladoEm < JANELA_TECLADO_MS) return false;
  if (REVISAO.test(de) && REVISAO.test(info.toLocation.pathname)) return false;
  return ["fade"];
}
