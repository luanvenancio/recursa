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
 * Prazo, a mesma forma em todas as telas: só o prazo curto ganha pílula (âmbar), porque é o
 * que pede ação. Os outros ficam em texto cinza, para a cor continuar significando "olhe aqui".
 */
/** Prazo de recurso: texto curto; ponto amarelo até 7 dias, vermelho até 2. Sem pílula. */
export function Prazo({ dias }: { dias: number }) {
  const texto = dias === 0 ? "hoje" : `${dias} ${dias === 1 ? "dia" : "dias"}`;
  if (dias > 7) return <span className="text-muted-foreground tabular-nums">{texto}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
      <span
        aria-hidden="true"
        className={
          dias <= 2 ? "size-1.5 rounded-full bg-destructive" : "size-1.5 rounded-full bg-warning"
        }
      />
      {texto}
    </span>
  );
}

/** Chance de recuperar, a mesma forma em todas as telas: porcentagem em cinza, depois do retorno. */
export function Chance({ chance, rotulo }: { chance: number; rotulo?: boolean }) {
  return (
    <span className="font-normal text-muted-foreground tabular-nums">
      {Math.round(chance * 100)}%{rotulo ? " de chance" : ""}
    </span>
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
        className={`flex size-4 items-center justify-center rounded-sm text-[9px] font-semibold ${
          TONS[indice % TONS.length]
        }`}
      >
        {nome.slice(0, 1)}
      </span>
      {nome}
    </span>
  );
}
