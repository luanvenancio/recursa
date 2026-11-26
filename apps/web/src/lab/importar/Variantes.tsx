import { Button } from "@/components/ui/button";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Check, TriangleAlert } from "lucide-react";
import { type ReactNode, createContext, useContext, useRef, useState } from "react";
import { App } from "../../App";
import { cruzar, naoCombinam } from "../../importar";
import type { PropsImportar } from "../../rotas";
import { reais } from "../versoes/comuns";
import { BotaoImportar, Picker, Resultado, type Variante, useImportar, useVariante } from "./comum";
import { type ArquivoRecebido, competenciaCurta } from "./dados";

/**
 * PROTÓTIPO (/lab). Três respostas para a mesma entrada do "Importar lote", variando só a
 * estrutura: lista de recebidos, duas etapas e resumo do lote. O resultado (erros, duplicado,
 * ressalva) é o mesmo nas três. Troque com o seletor no topo ou as teclas 1, 2 e 3.
 */
const VARIANTES: Variante[] = [
  { id: "recebidos", nome: "Recebidos" },
  { id: "etapas", nome: "Duas etapas" },
  { id: "resumo", nome: "Resumo do lote" },
];

type Imp = ReturnType<typeof useImportar>;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Painel inteiro aceita arquivo solto; o botão de escolher abre o seletor do sistema. */
function useEntrada(imp: Imp) {
  const input = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const alvo = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setArrastando(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastando(false);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setArrastando(false);
      void imp.receber(e.dataTransfer.files);
    },
  };
  const campo = (
    <input
      ref={input}
      type="file"
      multiple
      accept=".xml,.json,text/xml,application/xml,application/json"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(ev) => {
        void imp.receber(ev.target.files);
        ev.target.value = "";
      }}
    />
  );
  return { alvo, campo, arrastando, abrir: () => input.current?.click() };
}

function Cruzamento({ imp }: { imp: Imp }) {
  const { xml, dem } = imp.estado;
  if (!xml || !dem) return null;
  const c = cruzar(xml.dados, dem.dados);
  if (naoCombinam(c))
    return (
      <p className="flex items-start gap-1.5 text-xs text-warning-foreground">
        <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        Nenhuma guia do lote aparece no demonstrativo: ele parece ser de outro lote.
      </p>
    );
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <Check className="mt-px size-3.5 shrink-0 text-success-foreground" aria-hidden="true" />
      {c.noDemonstrativo} de {plural(c.guiasLote, "guia", "guias")} do lote aparecem no
      demonstrativo.
    </p>
  );
}

function Moldura({
  imp,
  props,
  descricao,
  children,
}: { imp: Imp; props: PropsImportar; descricao: string; children: ReactNode }) {
  const e = useEntrada(imp);
  const { estado } = imp;
  const nc = Boolean(
    estado.xml && estado.dem && naoCombinam(cruzar(estado.xml.dados, estado.dem.dados)),
  );
  return (
    <div {...e.alvo} className={cn("flex min-h-0 flex-1 flex-col", e.arrastando && "bg-muted/60")}>
      <SheetHeader className="px-5 pt-5 pb-4">
        <SheetTitle>Importar lote</SheetTitle>
        <SheetDescription className="text-corpo">{descricao}</SheetDescription>
      </SheetHeader>
      {e.campo}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5">
        <EntradaContexto.Provider value={e.abrir}>{children}</EntradaContexto.Provider>
        {estado.invalido ? (
          <p role="alert" className="text-xs text-destructive">
            {estado.invalido.nome}: {estado.invalido.mensagem}
          </p>
        ) : null}
        <Resultado
          fase={estado.fase}
          arquivo={estado.xml?.nome ?? null}
          onVerLote={props.onVerLote}
          onAceito={props.onAceito}
          onTentar={() => void imp.enviar()}
        />
      </div>
      <footer className="flex items-center justify-between gap-3 border-t px-5 py-3">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={e.abrir}>
          Escolher no computador
        </Button>
        <BotaoImportar estado={estado} naoCombinam={nc} onEnviar={() => void imp.enviar()} />
      </footer>
    </div>
  );
}

/** Deixa cada etapa abrir o seletor de arquivos do sistema. */
const EntradaContexto = createContext<() => void>(() => {});

// ---------------------------------------------------------------- 1. Recebidos

function LinhaRecebido({ r, onEscolher }: { r: ArquivoRecebido; onEscolher: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onEscolher}
        className="flex w-full items-baseline gap-3 px-3 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-corpo font-medium">
            {r.operadora} · {competenciaCurta(r.competencia)}
          </span>
          <span className="block truncate font-mono text-xs text-muted-foreground">
            {r.nomeLote}
          </span>
        </span>
        <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {plural(r.guias, "guia", "guias")} · {reais(r.faturado)}
          <span className="block">recebido {r.recebido}</span>
        </span>
      </button>
    </li>
  );
}

function ParEscolhido({ imp }: { imp: Imp }) {
  const { xml, dem } = imp.estado;
  const linha = (rotulo: string, nome: string | null, detalhe: string, qual: "xml" | "dem") => (
    <li className="flex items-baseline gap-3 px-3 py-2.5">
      <span className="w-24 shrink-0 text-xs text-muted-foreground">{rotulo}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-corpo">{nome ?? "—"}</span>
        <span className="block text-xs tabular-nums text-muted-foreground">{detalhe}</span>
      </span>
      {nome ? (
        <Button
          variant="link"
          size="xs"
          className="text-muted-foreground"
          onClick={() => imp.despachar({ tipo: "remover", qual })}
        >
          Remover
        </Button>
      ) : null}
    </li>
  );
  const op = xml?.dados.registroANS ? imp.operadoras.get(xml.dados.registroANS) : null;
  return (
    <ul className="divide-y rounded-md border" aria-label="Arquivos escolhidos">
      {linha(
        "Lote",
        xml?.nome ?? null,
        xml
          ? [
              op,
              competenciaCurta(xml.dados.competencia),
              plural(xml.dados.guias.length, "guia", "guias"),
              `${reais(xml.dados.valorFaturado)} faturados`,
            ]
              .filter(Boolean)
              .join(" · ")
          : "Exportado do sistema de faturamento, em XML TISS.",
        "xml",
      )}
      {linha(
        "Demonstrativo",
        dem?.nome ?? null,
        dem
          ? `${plural(dem.dados.linhas, "linha", "linhas")} · ${reais(dem.dados.valorPago)} pagos · ${dem.dados.comGlosa} com glosa`
          : "Baixado do portal da operadora.",
        "dem",
      )}
    </ul>
  );
}

function Recebidos({ imp }: { imp: Imp }) {
  const vazio = !imp.estado.xml && !imp.estado.dem;
  if (!vazio)
    return (
      <div className="space-y-2">
        <ParEscolhido imp={imp} />
        <Cruzamento imp={imp} />
      </div>
    );
  return (
    <section aria-labelledby="recebidos" className="space-y-2">
      <h3 id="recebidos" className="text-xs font-medium text-muted-foreground">
        Recebidos recentemente
      </h3>
      <ul className="divide-y rounded-md border">
        {imp.recebidos.map((r) => (
          <LinhaRecebido key={r.id} r={r} onEscolher={() => imp.escolher(r)} />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Cada lote vem com o demonstrativo dele. Arquivos de fora? Solte no painel.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- 2. Duas etapas

function Etapa({
  n,
  titulo,
  origem,
  feito,
  children,
}: { n: number; titulo: string; origem: string; feito: boolean; children: ReactNode }) {
  return (
    <section className="flex gap-3">
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
          feito ? "bg-foreground text-background" : "border text-muted-foreground",
        )}
        aria-hidden="true"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <h3 className="text-corpo font-semibold">{titulo}</h3>
          <p className="text-xs text-muted-foreground">{origem}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function Escolhido({
  nome,
  detalhe,
  onTrocar,
}: { nome: string; detalhe: string; onTrocar: () => void }) {
  return (
    <div className="flex items-baseline gap-3 rounded-md border px-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-corpo font-medium">{nome}</span>
        <span className="block text-xs tabular-nums text-muted-foreground">{detalhe}</span>
      </span>
      <Button variant="link" size="xs" className="text-muted-foreground" onClick={onTrocar}>
        Trocar
      </Button>
    </div>
  );
}

function DuasEtapas({ imp }: { imp: Imp }) {
  const abrir = useContext(EntradaContexto);
  const { xml, dem } = imp.estado;
  const op = xml?.dados.registroANS ? imp.operadoras.get(xml.dados.registroANS) : null;
  // O demonstrativo que acompanha o lote escolhido, se ele estiver entre os recebidos.
  const par = xml ? imp.recebidos.find((r) => r.nomeLote === xml.nome) : null;
  return (
    <div className="space-y-5">
      <Etapa
        n={1}
        titulo="Lote faturado"
        origem="O XML TISS exportado do sistema de faturamento."
        feito={Boolean(xml)}
      >
        {xml ? (
          <Escolhido
            nome={xml.nome}
            detalhe={[
              op,
              competenciaCurta(xml.dados.competencia),
              plural(xml.dados.guias.length, "guia", "guias"),
              `${reais(xml.dados.valorFaturado)} faturados`,
            ]
              .filter(Boolean)
              .join(" · ")}
            onTrocar={() => imp.despachar({ tipo: "remover", qual: "xml" })}
          />
        ) : (
          <ul className="space-y-1">
            {imp.recebidos.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => imp.escolher(r, "xml")}
                  className="flex w-full items-baseline justify-between gap-3 rounded px-2 py-1 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="truncate font-mono text-xs">{r.nomeLote}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r.operadora.replace(/^Operadora /, "")} · {competenciaCurta(r.competencia)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Etapa>

      <Etapa
        n={2}
        titulo="Demonstrativo de pagamento"
        origem="Baixado do portal da operadora, depois da análise do lote."
        feito={Boolean(dem)}
      >
        {dem ? (
          <Escolhido
            nome={dem.nome}
            detalhe={`${plural(dem.dados.linhas, "linha", "linhas")} · ${reais(dem.dados.valorPago)} pagos · ${dem.dados.comGlosa} com glosa`}
            onTrocar={() => imp.despachar({ tipo: "remover", qual: "dem" })}
          />
        ) : par ? (
          <div className="flex items-baseline gap-3 rounded-md border border-dashed px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-xs">{par.nomeDemonstrativo}</span>
              <span className="block text-xs text-muted-foreground">
                Do mesmo lote, recebido em {par.recebido}.
              </span>
            </span>
            <Button size="xs" variant="outline" onClick={() => imp.escolher(par, "dem")}>
              Usar este
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="outline" onClick={abrir} disabled={!xml}>
            Escolher demonstrativo
          </Button>
        )}
      </Etapa>
      <Cruzamento imp={imp} />
    </div>
  );
}

// ---------------------------------------------------------------- 3. Resumo do lote

function Numero({
  rotulo,
  valor,
  nota,
}: { rotulo: string; valor: string; nota?: string | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className="mt-0.5 text-destaque font-semibold tabular-nums">{valor}</dd>
      {nota ? <dd className="text-xs text-muted-foreground">{nota}</dd> : null}
    </div>
  );
}

function Resumo({ imp }: { imp: Imp }) {
  const { xml, dem } = imp.estado;
  if (!xml && !dem)
    return (
      <table className="w-full text-left">
        <caption className="pb-2 text-left text-xs font-medium text-muted-foreground">
          Recebidos recentemente
        </caption>
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th scope="col" className="py-1.5 pr-3 font-normal">
              Operadora
            </th>
            <th scope="col" className="py-1.5 pr-3 font-normal">
              Comp.
            </th>
            <th scope="col" className="py-1.5 pr-3 text-right font-normal">
              Faturado
            </th>
            <th scope="col" className="py-1.5 text-right font-normal">
              Recebido
            </th>
          </tr>
        </thead>
        <tbody className="text-corpo">
          {imp.recebidos.map((r) => (
            <tr key={r.id} className="border-b last:border-0 hover:bg-muted/60">
              <td className="py-2 pr-3">
                <button
                  type="button"
                  onClick={() => imp.escolher(r)}
                  className="text-left font-medium outline-none focus-visible:underline"
                >
                  {r.operadora.replace(/^Operadora /, "")}
                  <span className="block font-mono text-[11px] font-normal text-muted-foreground">
                    {r.nomeLote}
                  </span>
                </button>
              </td>
              <td className="py-2 pr-3 tabular-nums">{competenciaCurta(r.competencia)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{reais(r.faturado)}</td>
              <td className="py-2 text-right tabular-nums text-muted-foreground">{r.recebido}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );

  const op = xml?.dados.registroANS ? imp.operadoras.get(xml.dados.registroANS) : null;
  const faturado = xml?.dados.valorFaturado ?? null;
  const pago = dem?.dados.valorPago ?? null;
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-destaque font-semibold">
          {op ?? "Lote sem operadora"}
          {xml ? ` · ${competenciaCurta(xml.dados.competencia)}` : ""}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[xml?.nome ?? "falta o lote (XML)", dem?.nome ?? "falta o demonstrativo"].join(" + ")}
          {" · "}
          <button
            type="button"
            className="underline underline-offset-2 hover:text-foreground"
            onClick={() => {
              imp.despachar({ tipo: "remover", qual: "xml" });
              imp.despachar({ tipo: "remover", qual: "dem" });
            }}
          >
            trocar
          </button>
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-4 rounded-md border p-3">
        <Numero
          rotulo="Faturado"
          valor={faturado === null ? "—" : reais(faturado)}
          nota={xml ? plural(xml.dados.guias.length, "guia", "guias") : undefined}
        />
        <Numero
          rotulo="Pago"
          valor={pago === null ? "—" : reais(pago)}
          nota={dem ? `${dem.dados.comGlosa} linhas com glosa` : undefined}
        />
        <Numero
          rotulo="Não pago"
          valor={faturado !== null && pago !== null ? reais(Math.max(0, faturado - pago)) : "—"}
          nota="vira glosa na fila"
        />
      </dl>
      <Cruzamento imp={imp} />
    </div>
  );
}

// ---------------------------------------------------------------- harness

export function VariantesImportar(props: PropsImportar) {
  const [ativa, escolher] = useVariante(VARIANTES);
  return (
    <>
      <Picker variantes={VARIANTES} ativa={ativa} onEscolher={escolher} />
      {/* key: cada variante começa do zero, para comparar o mesmo percurso. */}
      <VarianteAtiva key={ativa} id={ativa} props={props} />
    </>
  );
}

function VarianteAtiva({ id, props }: { id: string; props: PropsImportar }) {
  const imp = useImportar(props);
  if (id === "etapas")
    return (
      <Moldura imp={imp} props={props} descricao="Dois arquivos, nesta ordem.">
        <DuasEtapas imp={imp} />
      </Moldura>
    );
  if (id === "resumo")
    return (
      <Moldura
        imp={imp}
        props={props}
        descricao="Confira o que a operadora pagou antes de importar."
      >
        <Resumo imp={imp} />
      </Moldura>
    );
  return (
    <Moldura
      imp={imp}
      props={props}
      descricao="Escolha um lote recebido ou solte os arquivos baixados do portal."
    >
      <Recebidos imp={imp} />
    </Moldura>
  );
}

/** /lab/importar: o app real, com as variantes no lugar do conteúdo do painel. */
export function LabImportar() {
  return <App basepath="/lab/importar" importar={(p) => <VariantesImportar {...p} />} />;
}
