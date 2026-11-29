import { cn } from "@/lib/utils";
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
 * Prazo de recurso, a mesma forma em todas as telas: só o prazo curto ganha pílula clara
 * (âmbar até 7 dias, vermelha até 2), porque é o que pede ação. Os outros ficam em texto cinza,
 * para a cor continuar significando "olhe aqui". A pílula usa o tamanho de letra de onde está.
 *
 * `coluna`: alinhamento ótico com o que está acima e abaixo (célula de tabela, valor sob um
 * rótulo). O texto da pílula começa onde começa o das linhas sem pílula; o fundo é que sai para
 * a esquerda (-ml-2 = px-2), dentro do respiro. Numa frase, depois de um separador, sem o recuo.
 *
 * `frase`: fora de uma coluna "Prazo", o número sozinho não diz do que se trata, então vira
 * "3 dias para recorrer" (cabeçalho da revisão).
 */
export function Prazo({
  dias,
  coluna = false,
  frase = false,
}: { dias: number; coluna?: boolean; frase?: boolean }) {
  const curto = dias === 0 ? "hoje" : `${dias} ${dias === 1 ? "dia" : "dias"}`;
  const texto = !frase ? curto : dias === 0 ? "último dia para recorrer" : `${curto} para recorrer`;
  if (dias > 7) return <span className="text-muted-foreground tabular-nums">{texto}</span>;
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 font-medium tabular-nums",
        coluna && "-ml-2",
        dias <= 2 ? "bg-destructive/10 text-destructive" : "bg-warning/15 text-warning-foreground",
      )}
    >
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
