import { Badge } from "@/components/reui/badge";
import { animate } from "motion";
import { useEffect, useRef, useState } from "react";
import { formatarReais } from "../../modelo-fila";

/** PROTÓTIPO (/lab/versoes). Peças comuns às versões. */

export const reais = (centavos: number) =>
  formatarReais(Math.round(centavos / 100) * 100).replace(",00", "");

export const prazoTexto = (dias: number) =>
  dias === 0 ? "vence hoje" : `vence em ${dias} ${dias === 1 ? "dia" : "dias"}`;

/** Número que "conta" até o novo valor; sem animação se a pessoa pediu menos movimento. */
export function Valor({ centavos }: { centavos: number }) {
  const [v, setV] = useState(centavos);
  const atual = useRef(centavos);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      atual.current = centavos;
      setV(centavos);
      return;
    }
    const a = animate(atual.current, centavos, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (x) => {
        atual.current = x;
        setV(x);
      },
    });
    return () => a.stop();
  }, [centavos]);
  return <span className="tabular-nums">{reais(v)}</span>;
}

/**
 * Dinheiro para colunas: sempre com centavos e algarismos tabulares, para a vírgula ficar
 * alinhada de uma linha para outra. Os centavos saem em cinza, para o valor em reais mandar.
 */
export function Moeda({ centavos }: { centavos: number }) {
  const [inteiro, resto] = formatarReais(centavos).split(",");
  return (
    <span className="tabular-nums">
      {inteiro}
      <span className="text-muted-foreground">,{resto}</span>
    </span>
  );
}

/**
 * Prazo. Na tabela, só o prazo curto ganha pílula (amarela): é o que pede ação. Os outros
 * ficam em texto cinza, para a cor continuar significando "olhe aqui".
 */
export function PilulaPrazo({ dias, tabela }: { dias: number; tabela?: boolean }) {
  const urgente = dias <= 7;
  if (tabela && !urgente) {
    return <span className="text-muted-foreground tabular-nums">{dias} dias</span>;
  }
  return (
    <Badge variant={urgente ? "warning-light" : "invert-light"} radius="full">
      {tabela ? (dias === 0 ? "hoje" : `${dias} ${dias === 1 ? "dia" : "dias"}`) : prazoTexto(dias)}
    </Badge>
  );
}

/** Faixas pensadas para os dados sintéticos, onde a chance vai de 15% a 40%. */
export const nivelChance = (chance: number) =>
  chance >= 0.4 ? "Alta" : chance >= 0.25 ? "Média" : "Baixa";

export function PilulaChance({ chance, curta }: { chance: number; curta?: boolean }) {
  const nivel = nivelChance(chance);
  return (
    <Badge variant={nivel === "Alta" ? "success-light" : "invert-light"} radius="full">
      {nivel}
      {curta ? "" : ` · ${Math.round(chance * 100)}%`}
    </Badge>
  );
}

const TONS = [
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
];

/** Ícone-letra da operadora, no lugar do logotipo que o Attio mostra nas empresas. */
export function Operadora({ nome, indice }: { nome: string; indice: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`flex size-4 items-center justify-center rounded-[4px] text-[9px] font-semibold ${
          TONS[indice % TONS.length]
        }`}
      >
        {nome.slice(0, 1)}
      </span>
      {nome}
    </span>
  );
}
