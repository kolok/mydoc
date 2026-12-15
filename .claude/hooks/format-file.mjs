#!/usr/bin/env node
// Hook PostToolUse : formate et lint le fichier que Claude vient d'éditer.
// Remonte les erreurs ESLint restantes à Claude (exit 2) pour correction immédiate.
import { execFileSync } from "node:child_process";
import path from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const file = JSON.parse(input || "{}")?.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
if (!file || !/\.(ts|tsx|mjs|css)$/.test(file)) process.exit(0);
const rel = path.relative(root, file);
if (rel.startsWith("..") || /^(node_modules|drizzle|\.next|src\/components\/ui)\//.test(rel)) process.exit(0);

const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "pipe", encoding: "utf8" });
try {
  run("pnpm", ["exec", "prettier", "--write", "--log-level", "warn", rel]);
} catch {}
if (/\.(ts|tsx)$/.test(rel)) {
  try {
    run("pnpm", ["exec", "eslint", "--fix", rel]);
  } catch (e) {
    process.stderr.write(`ESLint signale des problèmes dans ${rel} :\n${e.stdout ?? e.message}`);
    process.exit(2);
  }
}
