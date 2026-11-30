import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { Pilula, TituloSecao } from "./comuns";

/** O "Antes de aprovar" da revisão: só o que falta, e as provas, que são da faturista. */
export type ItemParaEnviar = {
  id: string;
  /** ok: feito; alerta: vale olhar, não bloqueia; erro: bloqueia; pendente: falta a faturista. */
  estado: "ok" | "alerta" | "erro" | "pendente";
  titulo: string;
  /** O que fazer, ou (nas provas) o que separar, separado por " · ". */
  detalhe?: string;
};

/** O selo de pronto: entra com leve mola, o check se desenha e uma onda sai uma vez. */
function Selo() {
  return (
    <span className="aprova-selo relative flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-white">
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
        <path
          className="aprova-traco"
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Provas como linhas marcáveis. Quando a última é marcada, o cartão vira o selo "Pronto para
 * enviar" com as provas embaixo e "Desfazer": um elemento só, no lugar das provas. O verde fica
 * só aqui, como resposta ao que a pessoa acabou de fazer.
 */
function Provas({
  provas,
  onProvas,
}: { provas: readonly string[]; onProvas: (ok: boolean) => void }) {
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [feito, setFeito] = useState(false);
  // A espera que deixa o último check aparecer não pode valer para outra glosa.
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    [],
  );
  const alternar = (p: string) => {
    const novas = marcadas.includes(p) ? marcadas.filter((x) => x !== p) : [...marcadas, p];
    setMarcadas(novas);
    if (espera.current) clearTimeout(espera.current);
    if (novas.length === provas.length) {
      espera.current = setTimeout(() => {
        setFeito(true);
        onProvas(true);
      }, 260);
    }
  };
  const desfazer = () => {
    setFeito(false);
    setMarcadas([]);
    onProvas(false);
  };
  if (feito) {
    return (
      <div className="aprova-final group flex items-center gap-3">
        <Selo />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Pronto para enviar</p>
          <p className="text-xs text-muted-foreground">Provas em mãos: {provas.join(" · ")}</p>
        </div>
        <button
          type="button"
          onClick={desfazer}
          className="aprova-desfazer shrink-0 rounded px-1 text-xs text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Desfazer
        </button>
      </div>
    );
  }
  return (
    <div className="aprova-cartao space-y-3">
      <p className="text-destaque font-semibold">Você tem as provas em mãos?</p>
      <ul className="space-y-2">
        {provas.map((p, i) => {
          const on = marcadas.includes(p);
          return (
            <li key={p}>
              <label
                htmlFor={`prova-${i}`}
                className={cn(
                  "aprova-opcao flex cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-2",
                  on ? "border-foreground/15 bg-muted/60" : "hover:bg-muted/40",
                )}
              >
                <Checkbox id={`prova-${i}`} checked={on} onCheckedChange={() => alternar(p)} />
                {p}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Só o que falta: falhas que bloqueiam (pílula vermelha) ou pedem olhar (âmbar), e as provas.
 * O que o sistema confere sozinho e passou não aparece; o erro da guia já está na Conferência.
 */
export function AntesDeAprovar({
  itens,
  provas,
  onProvas,
}: {
  itens: ItemParaEnviar[];
  provas: readonly string[];
  onProvas: (ok: boolean) => void;
}) {
  const falhas = itens.filter(
    (i) => i.id !== "provas" && i.id !== "guia" && (i.estado === "erro" || i.estado === "alerta"),
  );
  return (
    <section aria-labelledby="antes-de-aprovar" className="space-y-2.5 text-corpo">
      <TituloSecao id="antes-de-aprovar">Antes de aprovar</TituloSecao>
      <div className="space-y-4 rounded-lg border bg-background p-4">
        {falhas.length > 0 ? (
          <ul className="space-y-2">
            {falhas.map((f) => (
              <li key={f.id} className="space-y-1">
                <Pilula tom={f.estado === "erro" ? "erro" : "alerta"}>{f.titulo}</Pilula>
                {f.detalhe ? <p className="text-muted-foreground">{f.detalhe}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <Provas provas={provas} onProvas={onProvas} />
      </div>
    </section>
  );
}

/** O que impede o envio, em palavras: a primeira falha que bloqueia, ou as provas. */
export function oQueFalta(itens: readonly ItemParaEnviar[]): string {
  const erro = itens.find((i) => i.id !== "provas" && i.estado === "erro");
  if (erro) return erro.titulo;
  const provas = itens.find((i) => i.id === "provas");
  return provas && provas.estado !== "ok" ? "Falta confirmar as provas" : "";
}
