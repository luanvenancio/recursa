import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

// /lab: app atual + painel do documento na revisão (src/lab/documento), protótipo descartável.
const Lab = lazy(() =>
  import("./lab/documento/LabDocumento").then((m) => ({ default: m.LabDocumento })),
);
const Versoes = lazy(() => import("./lab/versoes/Versoes").then((m) => ({ default: m.Versoes })));
// /lab/importar: o app inteiro com as variantes do painel "Importar lote" (src/lab/importar).
const LabImportar = lazy(() =>
  import("./lab/importar/Variantes").then((m) => ({ default: m.LabImportar })),
);
const caminho = window.location.pathname.replace(/\/+$/, "");
const noLabImportar = caminho === "/lab/importar" || caminho.startsWith("/lab/importar/");
const nasVersoes = caminho === "/lab/versoes";
const noLab = !nasVersoes && !noLabImportar && (caminho === "/lab" || caminho.startsWith("/lab/"));

const root = document.getElementById("root");
if (!root) throw new Error("elemento #root não encontrado");

createRoot(root).render(
  <StrictMode>
    {noLabImportar ? (
      <Suspense fallback={null}>
        <LabImportar />
      </Suspense>
    ) : nasVersoes ? (
      <Suspense fallback={null}>
        <Versoes />
      </Suspense>
    ) : noLab ? (
      <Suspense fallback={null}>
        <Lab />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
