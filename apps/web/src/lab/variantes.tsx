import { useEffect, useState } from "react";

/** PROTÓTIPOS (/lab): seletor de variantes (?variant=) com teclas 1..n e Alt+setas. */
export type Variante = { id: string; nome: string };

export function useVariante(variantes: readonly Variante[]) {
  const ler = () => {
    const v = new URLSearchParams(window.location.search).get("variant");
    return variantes.some((x) => x.id === v) ? (v as string) : (variantes[0]?.id ?? "");
  };
  const [ativa, setAtiva] = useState(ler);
  const escolher = (id: string) => {
    const q = new URLSearchParams(window.location.search);
    q.set("variant", id);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
    setAtiva(id);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: atalhos fixos
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, [contenteditable]")) return;
      const i = variantes.findIndex((v) => v.id === ler());
      const n = Number(e.key);
      if (n >= 1 && n <= variantes.length) escolher(variantes[n - 1]?.id ?? "");
      else if (e.key === "ArrowRight" && e.altKey)
        escolher(variantes[(i + 1) % variantes.length]?.id ?? "");
      else if (e.key === "ArrowLeft" && e.altKey)
        escolher(variantes[(i - 1 + variantes.length) % variantes.length]?.id ?? "");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  return [ativa, escolher] as const;
}

const estilo = `
.variant-picker{position:fixed;bottom:24px;left:24px;z-index:2147483647;display:flex;gap:2px;padding:4px;border-radius:999px;background:rgb(20 20 20/.9);box-shadow:inset 0 0 0 1px rgb(255 255 255/.1),0 8px 24px rgb(0 0 0/.25);font:13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;user-select:none;pointer-events:auto}
.variant-picker button{padding:7px 14px;border:0;border-radius:999px;background:none;color:rgb(255 255 255/.6);cursor:pointer}
.variant-picker button:hover{color:rgb(255 255 255/.85)}
.variant-picker button[aria-current="true"]{background:rgb(255 255 255/.14);color:#fff}
.variant-picker button:focus-visible{outline:2px solid rgb(255 255 255/.7);outline-offset:2px}`;

export function Picker({
  variantes,
  ativa,
  onEscolher,
}: { variantes: readonly Variante[]; ativa: string; onEscolher: (id: string) => void }) {
  return (
    <>
      <style>{estilo}</style>
      <nav className="variant-picker" aria-label="Variantes">
        {variantes.map((v, i) => (
          <button
            key={v.id}
            type="button"
            aria-current={v.id === ativa ? "true" : undefined}
            title={`Tecla ${i + 1}`}
            onClick={() => onEscolher(v.id)}
          >
            {v.nome}
          </button>
        ))}
      </nav>
    </>
  );
}
