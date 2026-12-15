#!/usr/bin/env node
// Hook Stop : avant de rendre la main, Claude doit avoir typecheck + lint + tests unitaires verts.
// En cas d'échec, la sortie est renvoyée à Claude (exit 2) pour qu'il corrige.
import { spawnSync } from "node:child_process";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const payload = JSON.parse(input || "{}");
// Évite une boucle infinie si Claude est déjà en train de corriger suite à ce hook.
if (payload.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const r = spawnSync("pnpm", ["-s", "verify"], { cwd: root, encoding: "utf8" });
if (r.status !== 0) {
  const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.trim().split("\n").slice(-60).join("\n");
  process.stderr.write(`pnpm verify a échoué — corrige avant de terminer :\n${out}\n`);
  process.exit(2);
}
