/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "domain-nao-importa-outras-camadas",
      severity: "error",
      comment: "domain é puro: não importa application, ports, adapters nem apps/*.",
      from: { path: "^packages/core/src/domain" },
      to: {
        path: [
          "^packages/core/src/application",
          "^packages/core/src/ports",
          "^packages/core/src/adapters",
          "^apps/",
        ],
      },
    },
    {
      name: "application-so-importa-domain-e-ports",
      severity: "error",
      comment: "application orquestra domain + ports, nunca adapters ou apps/* diretamente.",
      from: { path: "^packages/core/src/application" },
      to: { path: ["^packages/core/src/adapters", "^apps/"] },
    },
    {
      name: "adapters-nao-importa-application",
      severity: "error",
      comment: "adapters implementa ports; nunca depende de application.",
      from: { path: "^packages/core/src/adapters" },
      to: { path: ["^packages/core/src/application", "^apps/"] },
    },
    {
      name: "api-nao-importa-domain-diretamente",
      severity: "error",
      comment: "apps/api fala com application (e tipos de ports); domain é implementação interna do core.",
      from: { path: "^apps/api" },
      to: { path: "^packages/core/src/domain" },
    },
    {
      name: "web-nao-importa-core",
      severity: "error",
      comment: "apps/web só consome a API HTTP, nunca packages/core diretamente.",
      from: { path: "^apps/web" },
      to: { path: "^packages/core" },
    },
    {
      name: "no-circular",
      severity: "error",
      comment: "nenhum import circular entre pastas de packages/core.",
      from: { path: "^packages/core" },
      to: { circular: true },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.base.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
    exclude: {
      path: "node_modules|dist|\\.test\\.ts$",
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
