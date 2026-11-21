import { cn } from "@/lib/utils";
import { Check, Circle, CircleAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { RegistroPagamento } from "../../api";
import { contaDoEnvio } from "../../modelo-pagamentos";
import type { Fase } from "./useRevisao";

/** Peças da revisão do recurso: o quadro "Antes de aprovar" e as respostas da operadora. */
export type ItemParaEnviar = {
  id: string;
  /** ok: feito; alerta: vale olhar, não bloqueia; erro: bloqueia; pendente: falta a faturista. */
  estado: "ok" | "alerta" | "erro" | "pendente";
  titulo: string;
  /** O que fazer. Só aparece enquanto o item não está feito. */
  detalhe?: string;
  /** Controle no lugar do ícone (ex.: a caixa "tenho em mãos"). */
  controle?: ReactNode;
  /** Id do controle, para o título também marcá-lo ao clicar. */
  controleId?: string;
  /** Quando feito, deixa a faturista desfazer clicando no item. */
  aoDesfazer?: () => void;
};

const ESTADO = {
  alerta: { Icone: TriangleAlert, classe: "text-warning-foreground", rotulo: "Vale olhar" },
  erro: { Icone: CircleAlert, classe: "text-destructive", rotulo: "Corrigir" },
  pendente: { Icone: Circle, classe: "text-muted-foreground", rotulo: "Falta você" },
} as const;

const GRAVIDADE = { erro: 0, alerta: 1, pendente: 2, ok: 3 } as const;

/** O que bloqueia vem primeiro, depois o que vale olhar, depois o que falta. */
const porGravidade = (a: ItemParaEnviar, b: ItemParaEnviar) =>
  GRAVIDADE[a.estado] - GRAVIDADE[b.estado];

function Feito({ item }: { item: ItemParaEnviar }) {
  const conteudo = (
    <>
      <Check className="size-3.5 text-success" aria-hidden="true" />
      <span className="sr-only">Feito: </span>
      {item.titulo}
    </>
  );
  const chip = "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[13px]";
  return (
    <li>
      {item.aoDesfazer ? (
        <button
          type="button"
          title="Desmarcar"
          onClick={item.aoDesfazer}
          className={cn(
            chip,
            "outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          {conteudo}
        </button>
      ) : (
        <span className={chip}>{conteudo}</span>
      )}
    </li>
  );
}

function Pendente({ item }: { item: ItemParaEnviar }) {
  const estado = item.estado === "ok" ? "pendente" : item.estado;
  const { Icone, classe, rotulo } = ESTADO[estado];
  const titulo = (
    <>
      <span className="sr-only">{rotulo}: </span>
      {item.titulo}
    </>
  );
  return (
    <li className="flex items-start gap-3 px-3 py-3 text-[13px]">
      {item.controle ? (
        <span className="mt-0.5 shrink-0">{item.controle}</span>
      ) : (
        <Icone className={cn("mt-0.5 size-4 shrink-0", classe)} aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {item.controleId ? (
            <label htmlFor={item.controleId} className="cursor-pointer">
              {titulo}
            </label>
          ) : (
            titulo
          )}
        </p>
        {item.detalhe ? <p className="mt-0.5 text-muted-foreground">{item.detalhe}</p> : null}
      </div>
    </li>
  );
}

/**
 * O que falta antes de aprovar. O que já está feito vira um chip no alto; o que ainda falta
 * fica embaixo, em lista, com o que fazer, até ser resolvido. Quando nada falta, sobram só os
 * chips, sem destaque: o botão de aprovar habilitado é o sinal.
 */
export function AntesDeAprovar({ itens }: { itens: ItemParaEnviar[] }) {
  const feitos = itens.filter((i) => i.estado === "ok");
  const faltam = itens.filter((i) => i.estado !== "ok").sort(porGravidade);
  return (
    <section aria-labelledby="antes-de-aprovar" className="space-y-2.5">
      <h2 id="antes-de-aprovar" className="text-sm font-semibold">
        Antes de aprovar
      </h2>
      {feitos.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {feitos.map((i) => (
            <Feito key={i.id} item={i} />
          ))}
        </ul>
      ) : null}
      {faltam.length > 0 ? (
        <ul className="divide-y rounded-lg border bg-background">
          {faltam.map((i) => (
            <Pendente key={i.id} item={i} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Resposta da glosa enviada logo antes, no topo da próxima, com a mesma conta de Pagamentos. */
export function AvisoAnterior({ registro }: { registro: RegistroPagamento }) {
  const c = contaDoEnvio(registro);
  return (
    <output className="entra-suave flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-[13px] tabular-nums">
      <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
      {c.pago ? (
        <span>
          Enviado. Valor recuperado {c.recuperado}, taxa de êxito {c.taxa} = {c.taxaCobrada}.{" "}
          <span className="font-medium">Fica para a clínica {c.fica}.</span>
        </span>
      ) : (
        <span>Enviado. A operadora negou o recurso, então não há taxa de êxito.</span>
      )}
    </output>
  );
}

/** Resposta da operadora ao último recurso enviado, com a conta da taxa de êxito. */
export function Resposta({ fase }: { fase: Extract<Fase, { tipo: "respondido" }> }) {
  const c = contaDoEnvio(fase.registro);
  return (
    <section aria-live="polite" className="entra-suave rounded-lg border p-4">
      <h3
        className={cn(
          "text-sm font-semibold",
          c.pago ? "text-success-foreground" : "text-destructive",
        )}
      >
        {c.pago ? `A operadora pagou ${c.recuperado}` : "A operadora negou o recurso"}
      </h3>
      {c.pago ? (
        <dl className="mt-3 space-y-1.5 text-[13px] tabular-nums">
          <div className="flex justify-between">
            <dt>Valor recuperado</dt>
            <dd>{c.recuperado}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Taxa de êxito cobrada ({c.taxa} do valor pago)</dt>
            <dd>{c.taxaCobrada}</dd>
          </div>
          <div className="flex justify-between border-t pt-1.5 font-semibold">
            <dt>Fica para a clínica</dt>
            <dd>{c.fica}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-1 text-[13px] text-muted-foreground">
          Nada foi pago, então não há taxa de êxito.
        </p>
      )}
    </section>
  );
}
