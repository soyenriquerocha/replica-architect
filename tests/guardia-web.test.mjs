// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// guardia-web.mjs: cada WebFetch pasa por las reglas «web» de guardia-reglas.json. Código ajeno, tiendas y reseñas, y
// direcciones internas se niegan; las páginas públicas pasan. Los hooks del plugin y de la plantilla la registran.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cargarReglasWeb, decidirWeb, decidirUrl } from "../scripts/guardia-web.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "scripts", "guardia-web.mjs");
const { reglas, errores } = cargarReglasWeb(path.join(RAIZ, "scripts", "guardia-reglas.json"));

test("las reglas web cargan sin errores", () => {
  assert.deepEqual(errores, []);
  assert.ok(reglas.length >= 3);
});

test("se niegan código ajeno, instaladores, tiendas, reseñas y direcciones internas", () => {
  for (const url of [
    "https://habitrek.example/assets/index-a1b2c3.js",
    "https://habitrek.example/static/js/main.chunk.js.map",
    "https://habitrek.example/descargas/habitrek.apk",
    "https://play.google.com/store/apps/details?id=com.habitrek",
    "https://apps.apple.com/mx/app/habitrek/id123",
    "https://www.trustpilot.com/review/habitrek.example",
    "https://www.reddit.com/r/habitrek/",
    "https://api.habitrek.example/v2/users",
    "https://habitrek.example/api/v2/habitos",
    "https://habitrek.example/graphql",
  ]) assert.equal(decidirUrl(url, reglas).decision, "niega", url);
});

test("pasan las páginas públicas y la documentación", () => {
  for (const url of [
    "https://habitrek.example/precios",
    "https://habitrek.example/ayuda/recordatorios",
    "https://docs.habitrek.example/api/habitos",
    "https://developer.apple.com/app-store/review/guidelines/",
    "https://play.google.com/console/about/",
    "http://localhost:3000/app.js",
    // Documentación que las skills necesitan, aunque traiga /api/ en la ruta.
    "https://playwright.dev/docs/api/class-page",
    "https://nodejs.org/api/fs.html",
    "https://supabase.com/docs/guides/api",
    "https://vuejs.org/api/",
    "https://developer.mozilla.org/en-US/docs/Web/API/fetch",
    "https://docs.stripe.com/api",
    "https://nextjs.org/docs/app/api-reference",
  ]) assert.equal(decidirUrl(url, reglas).decision, "pasa", url);
  // Una API o un panel de la app sigue negándose aunque el sitio tenga documentación en otra ruta.
  for (const url of ["https://app.habitrek.example/admin", "https://habitrek.example/internal/flags"]) assert.equal(decidirUrl(url, reglas).decision, "niega", url);
  assert.equal(decidirWeb({ tool_name: "Read", tool_input: { url: "https://habitrek.example/app.js" } }, { reglas }).decision, "pasa");
});

test("modo hook: responde deny con motivo; lo demás no imprime nada", () => {
  const hook = (entrada) => spawnSync(process.execPath, [SCRIPT], { input: JSON.stringify(entrada), encoding: "utf8" });
  const no = hook({ tool_name: "WebFetch", tool_input: { url: "https://habitrek.example/assets/index.js", prompt: "x" }, permission_mode: "bypassPermissions" });
  assert.equal(no.status, 0);
  const j = JSON.parse(no.stdout);
  assert.equal(j.hookSpecificOutput.permissionDecision, "deny");
  assert.match(j.hookSpecificOutput.permissionDecisionReason, /web-codigo-ajeno/);
  const si = hook({ tool_name: "WebFetch", tool_input: { url: "https://habitrek.example/precios", prompt: "x" } });
  assert.equal(si.status, 0);
  assert.equal(si.stdout, "");
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--help"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--probar", "https://api.habitrek.example/x"]).status, 1);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--nada"]).status, 2);
});

test("hooks.json y la plantilla registran la guardia web para WebFetch", () => {
  const hooks = JSON.parse(fs.readFileSync(path.join(RAIZ, "hooks", "hooks.json"), "utf8"));
  assert.ok(hooks.hooks.PreToolUse.some((h) => h.matcher === "WebFetch" && h.hooks.some((x) => /guardia-web\.mjs/.test(x.command))));
  const settings = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "settings.json"), "utf8"));
  assert.ok(settings.hooks.PreToolUse.some((h) => h.matcher === "WebFetch" && h.hooks.some((x) => /\.claude\/hooks\/guardia-web\.mjs/.test(x.command))));
});
