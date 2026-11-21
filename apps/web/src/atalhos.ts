import { useEffect, useRef } from "react";
import { marcarTeclado } from "./transicao";

/**
 * Atalhos de teclado de uma tela. Chave: a tecla (`j`, `Enter`, `Escape`) ou `mod+Enter`
 * (Ctrl no Windows/Linux, ⌘ no Mac). Não disparam enquanto a pessoa digita (campo, editor)
 * nem com um popover ou menu aberto: lá as teclas são deles.
 */
export function useAtalhos(mapa: Record<string, () => void>, ativo = true) {
  const atual = useRef(mapa);
  atual.current = mapa;

  useEffect(() => {
    if (!ativo) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey) return;
      const mod = e.ctrlKey || e.metaKey;
      const chave = `${mod ? "mod+" : ""}${e.key.length === 1 ? e.key.toLowerCase() : e.key}`;
      const acao = atual.current[chave];
      if (!acao) return;
      if (!mod && digitando(e.target)) return;
      if (document.querySelector("[data-radix-popper-content-wrapper], [role='dialog']")) return;
      e.preventDefault();
      // Ação de teclado é repetida o dia todo: a navegação que ela causar não anima.
      marcarTeclado();
      acao();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ativo]);
}

function digitando(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  return alvo.isContentEditable || alvo.matches("input, textarea, select, [role='textbox']");
}

/** Rótulo da tecla modificadora para dicas na tela. */
export const teclaMod =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
