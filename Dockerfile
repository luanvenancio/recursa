# Demo pública: um processo Bun serve o front compilado e a API (estado em memória, por visitante).
FROM oven/bun:1.3
WORKDIR /app

COPY . .
RUN bun install --frozen-lockfile && bun run build

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
USER bun
CMD ["bun", "apps/api/src/producao.ts"]
