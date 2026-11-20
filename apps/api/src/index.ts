import { criarApp } from "./app";
import { criarLlm } from "./llm";
import { criarAppPorVisitante } from "./visitantes";
import { criarDepsDemo } from "./wiring";

// Demo: adapters fake semeados pelo gerador sintético (nenhum dado real).
// Cada visitante (cookie) tem a sua demo, então POST /demo/reset só reinicia a de quem chamou.
// O LLM é um só para todos: o cache das redações é compartilhado (ver src/llm.ts).
const { llm, modo, modelo } = criarLlm();
const criar = () => criarDepsDemo(42, { llm });
const app = criarAppPorVisitante(async () => criarApp(await criar(), { reiniciar: criar }), {
  saude: () => ({ llm: modo, modelo: modo === "template" ? null : modelo }),
});

export default app;
