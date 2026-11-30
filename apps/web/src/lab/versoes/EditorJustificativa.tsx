import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { type Editor, Extension, type JSONContent, Node, mergeAttributes } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  EditorContent,
  type NodeViewProps,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CircleCheck } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { FatoCitavel, ReferenciaOferecida, Segmento } from "./justificativa";
import { origemDaFonte } from "./regras";

/**
 * Editor da justificativa, em Tiptap (o mesmo motor do bloco de editor da ReUI, que é pago).
 * Um parágrafo só, sem quebra de linha. O texto é livre; os fatos entram como "referências":
 * trechos com sublinhado pontilhado neutro, ligados a um fato conferido. Os fatos entram pela
 * barra "/", com o menu aberto no próprio cursor, ou por "Inserir fato" no canto. Números
 * digitados à mão, fora de uma referência, ficam com sublinhado ondulado âmbar ("sem fonte").
 */
type ContextoDasReferencias = {
  fatos: FatoCitavel[];
  /** Fontes que têm uma linha na conferência: só nelas faz sentido "ver na conferência". */
  fontesComLinha: ReadonlySet<string>;
  onVerFonte: (fonteId: string) => void;
  /** Com o painel de documentos: clicar na referência abre a fonte direto, sem popover. */
  abrirDireto: boolean;
};

/** As referências leem os fatos e a ação "ver na conferência" daqui, sem recriar o editor. */
const ContextoReferencias = createContext<ContextoDasReferencias>({
  fatos: [],
  fontesComLinha: new Set(),
  onVerFonte: () => undefined,
  abrirDireto: false,
});

function ChipReferencia({ node, deleteNode, editor }: NodeViewProps) {
  const opcoes = useContext(ContextoReferencias);
  const fonteId = String(node.attrs.fonteId);
  const fato = opcoes.fatos.find((f) => f.id === fonteId);
  const origem = origemDaFonte({ tipo: fato?.tipo ?? "fato", id: fonteId });
  const chip =
    "citavel citavel-texto cursor-pointer px-0.5 text-left underline decoration-foreground/35 decoration-dotted decoration-2 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const texto = String(node.attrs.texto);
  // Um <button> vira um bloco: a citação longa não quebra com o texto e o ponto cai sozinho
  // na linha de baixo. Um span com papel de botão quebra como texto.
  const emLinha = (rotulo: string, onClick?: () => void) => (
    // biome-ignore lint/a11y/useSemanticElements: <button> não quebra linha dentro do parágrafo
    <span
      role="button"
      tabIndex={0}
      contentEditable={false}
      aria-label={rotulo}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      className={chip}
    >
      {texto}
    </span>
  );
  if (opcoes.abrirDireto) {
    const rotulo = `${texto}, abrir a fonte (${origem})`;
    return (
      <NodeViewWrapper as="span" data-referencia="" data-fonte-id={fonteId} className="inline">
        {emLinha(rotulo, () => opcoes.onVerFonte(fonteId))}
      </NodeViewWrapper>
    );
  }
  return (
    <NodeViewWrapper
      as="span"
      data-referencia=""
      data-fonte-id={fonteId}
      className="group/ref inline"
    >
      <Popover>
        <PopoverTrigger asChild>{emLinha(`${texto}, fato conferido pelo sistema`)}</PopoverTrigger>
        <PopoverContent align="start" className="w-80 space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="success-light" radius="full">
              <CircleCheck aria-hidden="true" />
              Conferido pelo sistema
            </Badge>
            <span className="text-xs text-muted-foreground">Fonte: {origem}</span>
          </div>
          <p className="text-corpo">{fato?.descricao ?? "Fonte não encontrada."}</p>
          <div className="flex gap-2 pt-1">
            {opcoes.fontesComLinha.has(fonteId) ? (
              <Button size="xs" variant="outline" onClick={() => opcoes.onVerFonte(fonteId)}>
                Ver na conferência
              </Button>
            ) : null}
            {editor.isEditable ? (
              <Button size="xs" variant="ghost" onClick={() => deleteNode()}>
                Remover
              </Button>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
    </NodeViewWrapper>
  );
}

const Referencia = Node.create({
  name: "referencia",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { fonteId: { default: "" }, texto: { default: "" } };
  },
  parseHTML() {
    return [{ tag: "span[data-referencia]" }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { "data-referencia": "" }),
      String(node.attrs.texto),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ChipReferencia);
  },
});

/** A justificativa é um parágrafo só: nenhuma tecla de quebra faz nada. */
const SemQuebra = Extension.create({
  name: "semQuebra",
  addKeyboardShortcuts() {
    return { Enter: () => true, "Shift-Enter": () => true, "Mod-Enter": () => true };
  },
});

/** Sublinha em âmbar os números escritos à mão, que afirmam algo sem fonte. */
const NumerosSemFonte = Extension.create({
  name: "numerosSemFonte",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const decos: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return;
              for (const m of node.text.matchAll(/\d+(?:[.,]\d+)*/g)) {
                const de = pos + (m.index ?? 0);
                decos.push(Decoration.inline(de, de + m[0].length, { class: "numero-sem-fonte" }));
              }
            });
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});

/** Estável de propósito: o editor compara a lista de extensões por identidade. */
const EXTENSOES = [
  StarterKit.configure({
    heading: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    listKeymap: false,
    blockquote: false,
    codeBlock: false,
    code: false,
    bold: false,
    italic: false,
    strike: false,
    underline: false,
    link: false,
    horizontalRule: false,
    hardBreak: false,
    trailingNode: false,
    dropcursor: false,
  }),
  SemQuebra,
  NumerosSemFonte,
  Referencia,
];

export function paraDoc(segs: readonly Segmento[]): JSONContent {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: segs
          .filter((s) => s.texto !== "")
          .map((s) =>
            s.tipo === "texto"
              ? { type: "text", text: s.texto }
              : { type: "referencia", attrs: { fonteId: s.fonteId, texto: s.texto } },
          ),
      },
    ],
  };
}

export function deDoc(doc: JSONContent): Segmento[] {
  const filhos = doc.content?.[0]?.content ?? [];
  const segs: Segmento[] = [];
  for (const n of filhos) {
    if (n.type === "text" && n.text) segs.push({ tipo: "texto", texto: n.text });
    if (n.type === "referencia") {
      segs.push({
        tipo: "ref",
        fonteId: String(n.attrs?.fonteId ?? ""),
        texto: String(n.attrs?.texto ?? ""),
      });
    }
  }
  return segs;
}

/**
 * De que documento vem o fato, com os nomes das abas do painel de
 * documentos (Guia, Demonstrativo, Contrato), na ordem em que a faturista os lê.
 */
const DOCUMENTOS = ["Guia", "Demonstrativo", "Contrato"] as const;
function documentoDe(r: ReferenciaOferecida): (typeof DOCUMENTOS)[number] {
  if (r.tipo === "clausula" || r.tipo === "regra") return "Contrato";
  return r.fonteId.startsWith("fato:glosa:") ? "Demonstrativo" : "Guia";
}
/** "Valor glosado R$ 352,00" → rótulo "Valor glosado", valor "R$ 352,00". Cláusula: só o texto. */
function partes(r: ReferenciaOferecida): { rotulo: string; valor: string | null } {
  if (r.tipo === "clausula" || !r.rotulo.endsWith(r.texto) || r.rotulo === r.texto) {
    return { rotulo: r.texto, valor: null };
  }
  return { rotulo: r.rotulo.slice(0, -r.texto.length).trim(), valor: r.texto };
}

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Menu "/" aberto no cursor: onde a barra foi digitada, o que vem depois dela e onde desenhar. */
type MenuBarra = { de: number; consulta: string; x: number; y: number; indice: number };

const LARGURA_MENU = 320;

export function EditorJustificativa({
  iniciais,
  fatos,
  oferecidas,
  fontesComLinha,
  ativa,
  onMudar,
  onVerFonte,
  realce = null,
  onRealce,
}: {
  iniciais: Segmento[];
  fatos: FatoCitavel[];
  oferecidas: ReferenciaOferecida[];
  fontesComLinha: ReadonlySet<string>;
  /** Fontes em destaque (vindas de um clique em outro lugar da página). */
  ativa: string[];
  onMudar: (segs: Segmento[]) => void;
  onVerFonte: (fonteId: string) => void;
  /** Protótipo (/lab): fonte sob o mouse em outro lugar; e o aviso quando o mouse passa aqui. */
  realce?: string | null | undefined;
  onRealce?: ((id: string | null) => void) | undefined;
}) {
  const [menu, setMenu] = useState<MenuBarra | null>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  /** Posição da barra que a faturista dispensou com Esc: o menu não reabre nela. */
  const dispensadaRef = useRef<number | null>(null);

  // O editor guarda os callbacks de quando foi criado; as refs entregam sempre o mais novo.
  const onMudarRef = useRef(onMudar);
  onMudarRef.current = onMudar;
  const menuRef = useRef(menu);
  menuRef.current = menu;
  const atualizarMenuRef = useRef<(e: Editor) => void>(() => undefined);
  const escolherRef = useRef<(r: ReferenciaOferecida) => void>(() => undefined);
  const opcoesRef = useRef<ReferenciaOferecida[]>([]);
  /** O texto sugerido, como o editor o montou: base para saber se a faturista mudou algo. */
  const baseRef = useRef<string | null>(null);

  const consulta = normalizar(menu?.consulta ?? "");
  const filtradas = menu
    ? oferecidas.filter((r) =>
        normalizar(`${r.rotulo} ${r.texto} ${documentoDe(r)}`).includes(consulta),
      )
    : [];
  // O menu é agrupado por documento: a ordem das setas segue a dos grupos.
  const opcoes = [...filtradas].sort(
    (a, b) => DOCUMENTOS.indexOf(documentoDe(a)) - DOCUMENTOS.indexOf(documentoDe(b)),
  );
  opcoesRef.current = opcoes;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: EXTENSOES,
    content: paraDoc(iniciais),
    editorProps: {
      attributes: {
        "aria-label": "Justificativa para a operadora",
        class: "outline-none",
      },
      transformPastedText: (t) => t.replace(/\s*\n\s*/g, " "),
      handleKeyDown: (_view, e) => {
        const aberto = menuRef.current;
        if (!aberto) return false;
        const lista = opcoesRef.current;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const passo = e.key === "ArrowDown" ? 1 : -1;
          setMenu((m) =>
            m && lista.length > 0
              ? { ...m, indice: (m.indice + passo + lista.length) % lista.length }
              : m,
          );
          return true;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          const escolhida = lista[aberto.indice];
          if (!escolhida) return false;
          e.preventDefault();
          escolherRef.current(escolhida);
          return true;
        }
        if (e.key === "Escape") {
          dispensadaRef.current = aberto.de;
          setMenu(null);
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor: e }) => {
      baseRef.current = JSON.stringify(deDoc(e.getJSON()));
    },
    onUpdate: ({ editor: e }) => {
      onMudarRef.current(deDoc(e.getJSON()));
      atualizarMenuRef.current(e);
    },
    onSelectionUpdate: ({ editor: e }) => atualizarMenuRef.current(e),
    onBlur: () => setMenu(null),
  });

  /** Abre o menu quando o cursor está logo depois de uma barra, no início ou após um espaço. */
  atualizarMenuRef.current = (e) => {
    const { from, empty } = e.state.selection;
    const fechar = () => setMenu(null);
    if (!empty) return fechar();
    const $from = e.state.doc.resolve(from);
    const antes = $from.parent.textBetween(0, $from.parentOffset, undefined, "￼");
    const achou = /(?:^|[\s￼])\/([\p{L}\d]*)$/u.exec(antes);
    if (!achou) {
      dispensadaRef.current = null;
      return fechar();
    }
    const digitado = achou[1] ?? "";
    const de = from - digitado.length - 1;
    const caixa = caixaRef.current?.getBoundingClientRect();
    if (dispensadaRef.current === de || !caixa) return fechar();
    const ponto = e.view.coordsAtPos(de);
    setMenu((anterior) => ({
      de,
      consulta: digitado,
      x: Math.max(0, Math.min(ponto.left - caixa.left, caixa.width - LARGURA_MENU)),
      y: ponto.bottom - caixa.top + 4,
      indice: anterior?.consulta === digitado ? anterior.indice : 0,
    }));
  };

  escolherRef.current = (r) => {
    const aberto = menuRef.current;
    if (!editor || !aberto) return;
    editor
      .chain()
      .focus()
      .deleteRange({ from: aberto.de, to: editor.state.selection.from })
      .insertContent([
        { type: "referencia", attrs: { fonteId: r.fonteId, texto: r.texto } },
        { type: "text", text: " " },
      ])
      .run();
    setMenu(null);
  };

  const restaurar = () => {
    if (!editor) return;
    editor.commands.setContent(paraDoc(iniciais));
    onMudarRef.current(deDoc(editor.getJSON()));
  };

  /** O botão faz o mesmo que digitar a barra: o menu abre no cursor. */
  const inserirBarra = () => {
    if (!editor) return;
    const { from } = editor.state.selection;
    const anterior = editor.state.doc.textBetween(Math.max(0, from - 1), from, undefined, "￼");
    dispensadaRef.current = null;
    editor
      .chain()
      .focus()
      .insertContent(anterior && !/[\s￼]/.test(anterior) ? " /" : "/")
      .run();
  };

  // Destaca no texto as referências da fonte clicada em outro lugar da página.
  useEffect(() => {
    if (!editor) return;
    for (const el of editor.view.dom.querySelectorAll<HTMLElement>("[data-referencia]")) {
      const id = el.dataset.fonteId ?? "";
      const alvo = el.querySelector<HTMLElement>(".citavel");
      alvo?.toggleAttribute("data-ativo", ativa.includes(id));
      alvo?.toggleAttribute("data-realce", realce === id);
    }
  });

  // Mouse numa referência realça a mesma fonte na conferência e no documento.
  useEffect(() => {
    const dom = editor?.view.dom;
    if (!dom || !onRealce) return;
    const fonte = (e: Event) =>
      (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-referencia]")?.dataset
        .fonteId ?? null;
    const sobre = (e: Event) => onRealce(fonte(e));
    const sai = () => onRealce(null);
    dom.addEventListener("mouseover", sobre);
    dom.addEventListener("mouseleave", sai);
    return () => {
      dom.removeEventListener("mouseover", sobre);
      dom.removeEventListener("mouseleave", sai);
    };
  }, [editor, onRealce]);

  // Compara com o texto como o editor o montou (o editor junta trechos de texto vizinhos).
  const editado =
    editor !== null &&
    baseRef.current !== null &&
    JSON.stringify(deDoc(editor.getJSON())) !== baseRef.current;

  const atual = menu ? opcoes[menu.indice] : undefined;
  const anuncio = !menu
    ? ""
    : atual
      ? `${opcoes.length} ${opcoes.length === 1 ? "fato" : "fatos"}. ${partes(atual).rotulo}. Setas navegam, Enter insere, Esc fecha.`
      : `Nenhum fato com ${menu.consulta}`;

  return (
    <div className="rounded-lg border bg-background transition-[border-color,box-shadow] duration-150 ease-out has-[.ProseMirror-focused]:border-ring/50 has-[.ProseMirror-focused]:ring-3 has-[.ProseMirror-focused]:ring-ring/15">
      <div
        ref={caixaRef}
        className="justificativa relative px-5 py-4 text-destaque leading-relaxed text-pretty normal-nums [&_.tiptap]:max-w-[70ch]"
      >
        <ContextoReferencias.Provider
          value={{
            fatos,
            fontesComLinha,
            onVerFonte,
            abrirDireto: onRealce !== undefined,
          }}
        >
          <EditorContent editor={editor} />
        </ContextoReferencias.Provider>
        {/* O menu "/" abre sem mover o foco; esta região conta a quem não o vê o que mudou. */}
        <output className="sr-only">{anuncio}</output>
        {menu ? (
          <div
            style={{ left: menu.x, top: menu.y, width: LARGURA_MENU }}
            className="absolute z-50 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1 text-corpo leading-normal text-popover-foreground shadow-md"
          >
            {opcoes.length === 0 ? (
              <p className="px-2 py-1.5 text-muted-foreground">Nenhum fato com “{menu.consulta}”</p>
            ) : (
              DOCUMENTOS.map((doc) => {
                const doGrupo = opcoes.filter((r) => documentoDe(r) === doc);
                if (doGrupo.length === 0) return null;
                return (
                  <div key={doc} className="py-0.5">
                    <p className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
                      {doc}
                    </p>
                    <ul>
                      {doGrupo.map((r) => {
                        const i = opcoes.indexOf(r);
                        const { rotulo, valor } = partes(r);
                        return (
                          <li key={`${r.fonteId}|${r.texto}`}>
                            <button
                              type="button"
                              aria-current={i === menu.indice}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setMenu((m) => (m ? { ...m, indice: i } : m))}
                              onClick={() => escolherRef.current(r)}
                              className="flex w-full items-baseline justify-between gap-4 rounded-md px-2 py-1.5 text-left outline-none aria-[current=true]:bg-muted"
                            >
                              <span className={cn(valor === null && "line-clamp-2")}>{rotulo}</span>
                              {valor ? (
                                <span className="shrink-0 tabular-nums text-muted-foreground">
                                  {valor}
                                </span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </div>
      {/* O fato entra pelo "/" digitado; o botão faz o mesmo para quem não sabe o atalho.
          "Restaurar" só aparece quando há o que restaurar. */}
      <div className="flex items-center justify-end gap-1 px-2 pb-2">
        {editado ? (
          <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={restaurar}>
            Restaurar sugestão
          </Button>
        ) : null}
        <Button
          size="xs"
          variant="ghost"
          className="text-muted-foreground"
          onMouseDown={(e) => e.preventDefault()}
          onClick={inserirBarra}
        >
          Inserir fato
          <Kbd className="ml-1">/</Kbd>
        </Button>
      </div>
    </div>
  );
}
