import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

// /lab: protótipo descartável de interface (src/lab), fora do app principal.
const Lab = lazy(() => import("./lab/Lab").then((m) => ({ default: m.Lab })));
const Versoes = lazy(() => import("./lab/versoes/Versoes").then((m) => ({ default: m.Versoes })));
const caminho = window.location.pathname.replace(/\/+$/, "");
const noLab = caminho === "/lab";
const nasVersoes = caminho === "/lab/versoes";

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
      <App />
    )}
  </StrictMode>,
);
