import { useEffect, useRef, useState } from "react";

/**
 * Valor em dinheiro que, ao subir, conta até o novo número (500ms, ease-out) e fica verde por
 * um instante. É raro (uma vez por recurso pago), então pode ter esse cuidado; ao descer
 * (reiniciar a demo) e com menos movimento pedido, troca direto.
 */
export function NumeroAnimado({
  valor,
  formatar,
  className,
}: {
  valor: number;
  formatar: (n: number) => string;
  className?: string;
}) {
  const [mostrado, setMostrado] = useState(valor);
  const [subiu, setSubiu] = useState(false);
  const anterior = useRef(valor);

  useEffect(() => {
    const de = anterior.current;
    anterior.current = valor;
    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (valor <= de || semMovimento) {
      setMostrado(valor);
      return;
    }
    setSubiu(true);
    const inicio = performance.now();
    const DURACAO = 500;
    let quadro = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / DURACAO);
      const e = 1 - (1 - t) ** 3;
      setMostrado(Math.round(de + (valor - de) * e));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    const apagar = window.setTimeout(() => setSubiu(false), 1200);
    return () => {
      cancelAnimationFrame(quadro);
      window.clearTimeout(apagar);
      setMostrado(valor);
    };
  }, [valor]);

  return (
    <span
      className={`tabular-nums transition-colors duration-500 ${subiu ? "text-success-foreground" : ""} ${className ?? ""}`}
    >
      {formatar(mostrado)}
    </span>
  );
}
