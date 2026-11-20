import { criarApp } from "./app";
import { criarAppPorVisitante } from "./visitantes";
import { criarDepsDemo } from "./wiring";

// Demo: adapters fake semeados pelo gerador sintético (nenhum dado real).
// Cada visitante (cookie) tem a sua demo, então POST /demo/reset só reinicia a de quem chamou.
const app = criarAppPorVisitante(async () =>
  criarApp(await criarDepsDemo(), { reiniciar: () => criarDepsDemo() }),
);

export default app;
