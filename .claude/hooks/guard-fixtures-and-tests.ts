#!/usr/bin/env bun
import { existsSync } from "node:fs";

type ToolInput = {
  tool_name?: string;
  tool_input?: { file_path?: string };
};

const raw = await new Response(Bun.stdin.stream()).text();
let input: ToolInput;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}

const filePath = input.tool_input?.file_path;
if (!filePath) process.exit(0);

const normalized = filePath.replace(/\\/g, "/");

const isFixture = /\/fixtures\//.test(normalized) || normalized.startsWith("fixtures/");
const isTestFile = /\.(test|spec)\.ts$/.test(normalized);
const alreadyExists = existsSync(filePath);

if (isFixture) {
  console.error(
    "Bloqueado: edição em fixtures/ requer pedido explícito do usuário. Peça confirmação antes de editar.",
  );
  process.exit(2);
}

if (isTestFile && alreadyExists) {
  console.error(
    "Bloqueado: edição em teste já existente requer pedido explícito do usuário. Peça confirmação antes de editar.",
  );
  process.exit(2);
}

process.exit(0);
