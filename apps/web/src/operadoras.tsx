import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Operadoras da demo. FICTÍCIAS: nomes e marcas inventados para os dados sintéticos; não
 * representam nenhuma operadora real. A API só expõe o id ("op-alfa"); o nome e a marca
 * moram aqui, no web.
 */
type Marca = { nome: string; fundo: string; desenho: ReactNode };

const MARCAS: Record<string, Marca> = {
  "op-alfa": {
    nome: "Vértice Saúde",
    fundo: "#0f766e",
    desenho: <path d="M4 12.5 8 4l4 8.5H9.6L8 9 6.4 12.5Z" fill="#fff" />,
  },
  "op-beta": {
    nome: "Maré Assistência",
    fundo: "#1d4ed8",
    desenho: (
      <g fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round">
        <path d="M3 7c1.2-1.3 2.3-1.3 3.4 0s2.3 1.3 3.3 0 2.2-1.3 3.3 0" />
        <path d="M3 10.5c1.2-1.3 2.3-1.3 3.4 0s2.3 1.3 3.3 0 2.2-1.3 3.3 0" />
      </g>
    ),
  },
  "op-gama": {
    nome: "Ipê Saúde",
    fundo: "#be185d",
    desenho: (
      <g fill="#fff">
        <circle cx="8" cy="5" r="2" />
        <circle cx="10.9" cy="7.1" r="2" />
        <circle cx="9.8" cy="10.4" r="2" />
        <circle cx="6.2" cy="10.4" r="2" />
        <circle cx="5.1" cy="7.1" r="2" />
        <circle cx="8" cy="8" r="1.2" fill="#be185d" />
      </g>
    ),
  },
};

/** "op-alfa" → "Vértice Saúde". Id desconhecido: "Operadora X", a partir do id. */
export function nomeOperadora(id: string): string {
  const m = MARCAS[id];
  if (m) return m.nome;
  const nome = id.replace(/^op-/, "");
  return `Operadora ${nome.charAt(0).toUpperCase()}${nome.slice(1)}`;
}

/** Marca da operadora em 16px (ou `className`), com letra de reserva para id desconhecido. */
export function LogoOperadora({ id, className }: { id: string; className?: string }) {
  const m = MARCAS[id];
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn("size-4 shrink-0 rounded-[4px]", className)}
    >
      <rect width="16" height="16" rx="4" fill={m?.fundo ?? "#71717a"} />
      {m?.desenho ?? (
        <text
          x="8"
          y="11.5"
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#fff"
          fontFamily="system-ui"
        >
          {nomeOperadora(id)
            .replace(/^Operadora /, "")
            .charAt(0)}
        </text>
      )}
    </svg>
  );
}

/** Marca + nome, a mesma forma em tabela, filtros e revisão. */
export function OperadoraRotulo({ id }: { id: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <LogoOperadora id={id} />
      <span className="truncate">{nomeOperadora(id)}</span>
    </span>
  );
}
