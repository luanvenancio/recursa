import { criarApp } from "./app";
import { criarDepsDemo } from "./wiring";

// Demo: adapters fake semeados pelo gerador sintético (nenhum dado real).
const app = criarApp(await criarDepsDemo());

export default app;
