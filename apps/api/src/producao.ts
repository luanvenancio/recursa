import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import api from "./index";

// Deploy da demo: um processo só serve o front compilado (apps/web/dist) e a API em /api,
// na mesma origem, para o cookie do visitante valer sem CORS. Antes: `bun run build`.
const raiz = relative(process.cwd(), fileURLToPath(new URL("../../web/dist", import.meta.url)));

const app = new Hono();
app.mount("/api", api.fetch);
app.use("/assets/*", async (c, next) => {
  await next();
  // Arquivos do Vite levam hash no nome: podem ficar em cache para sempre.
  if (c.res.ok) c.header("cache-control", "public, max-age=31536000, immutable");
});
// Página pública do projeto: HTML estático, sem o app React.
app.get("/sobre", serveStatic({ root: raiz, path: "sobre.html" }));
app.use("*", serveStatic({ root: raiz }));
// O front decide a tela pelo caminho (/lab, /lab/versoes): o que não é arquivo cai no index.html.
app.get("*", serveStatic({ root: raiz, path: "index.html" }));

export default { port: Number(process.env.PORT ?? 3000), fetch: app.fetch };
