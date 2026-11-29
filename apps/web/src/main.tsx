import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { PainelDocumento } from "./lab/documento/LabDocumento";
import "./index.css";

// /lab: app atual + painel do documento na revisão (src/lab/documento), protótipo descartável.
const Lab = lazy(() =>
  import("./lab/documento/LabDocumento").then((m) => ({ default: m.LabDocumento })),
);
const Versoes = lazy(() => import("./lab/versoes/Versoes").then((m) => ({ default: m.Versoes })));
const caminho = window.location.pathname.replace(/\/+$/, "");
const nasVersoes = caminho === "/lab/versoes";
const noLab = !nasVersoes && (caminho === "/lab" || caminho.startsWith("/lab/"));

const root = document.getElementById("root");
if (!root) throw new Error("elemento #root não encontrado");

createRoot(root).render(
  <StrictMode>
    {nasVersoes ? (
      <Suspense fallback={null}>
        <Versoes />
      </Suspense>
    ) : noLab ? (
      <Suspense fallback={null}>
        <Lab />
      </Suspense>
    ) : (
      <App lateral={(a) => <PainelDocumento {...a} />} />
    )}
  </StrictMode>,
);
