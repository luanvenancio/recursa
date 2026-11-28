import { RouterProvider } from "@tanstack/react-router";
import { type ComponentProps, type ReactNode, useRef, useState } from "react";
import { ProvedorDados, useDados } from "./dados";
import type { PaginaRevisao } from "./lab/versoes/PaginaRevisao";
import { type PaginasLab, type PropsImportar, criarRouter } from "./rotas";

type Lateral = ComponentProps<typeof PaginaRevisao>["lateral"];
type Importar = ((p: PropsImportar) => ReactNode) | undefined;

function Rotas({
  lateral,
  importar,
  paginas,
  basepath,
}: { lateral: Lateral; importar: Importar; paginas: PaginasLab | undefined; basepath: string }) {
  const { cache, fila } = useDados();
  const filaAtual = useRef(fila);
  filaAtual.current = fila;
  const [router] = useState(() =>
    criarRouter({ cache, lateral, importar, paginas, fila: () => filaAtual.current }, basepath),
  );
  // Sem invalidar ao mudar a fila: a glosa recém-enviada sai da fila, mas a resposta dela
  // continua na tela. O loader confere a fila só ao navegar.
  return <RouterProvider router={router} />;
}

/**
 * App principal. Rotas em src/rotas.tsx, telas em src/telas.tsx, dados em src/dados.tsx.
 * Com `lateral` (protótipo em /lab), roda sob /lab com o painel de documentos na revisão.
 */
export function App({
  lateral,
  importar,
  paginas,
  basepath = "/",
}: { lateral?: Lateral; importar?: Importar; paginas?: PaginasLab | undefined; basepath?: string } = {}) {
  return (
    <ProvedorDados>
      <Rotas lateral={lateral} importar={importar} paginas={paginas} basepath={basepath} />
    </ProvedorDados>
  );
}
