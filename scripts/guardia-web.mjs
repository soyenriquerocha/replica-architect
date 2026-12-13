#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// guardia-web.mjs: el portero de WebFetch de Replica Architect. La guardia común (guardia.mjs) mira Bash, MCP y
// escrituras; esta mira la dirección que WebFetch va a leer y niega, por código, tres cosas que reconocer,
// oportunidad y lanzamiento prometen no hacer: bajar código o instaladores de otra app, leer tiendas de apps o sitios
// de reseñas con una herramienta, y entrar a direcciones internas (API, paneles).
//
// Uso:
//   - Hook PreToolUse con matcher «WebFetch» (hooks/hooks.json): recibe {tool_name, tool_input: {url}} por stdin.
//     Si la URL casa con una regla, responde permissionDecision «deny» con el motivo; si no, no dice nada (pasa).
//   - node guardia-web.mjs --probar <url>   dice qué pasaría con esa dirección (0 pasa · 1 se niega).
//   - node guardia-web.mjs --help
// Las reglas viven en guardia-reglas.json → «web.negar_siempre» (patrón contra la URL completa, sin distinguir
// mayúsculas). Se niegan en cualquier modo, con o sin ARQ_SI=1: no hay «sí» que las vuelva aceptables.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const AYUDA = `guardia-web.mjs: revisa la dirección de cada WebFetch antes de leerla.

Uso:
  node guardia-web.mjs                    modo hook: lee el evento PreToolUse por stdin
  node guardia-web.mjs --probar <url>     dice si esa dirección pasa o se niega
  node guardia-web.mjs --help             esta ayuda

Reglas: guardia-reglas.json → «web.negar_siempre» (o la ruta de ARQ_GUARDIA_REGLAS).
Salida de --probar: 0 pasa · 1 se niega · 2 error de uso.`;

export const rutaReglas = (env = process.env) => env.ARQ_GUARDIA_REGLAS || path.join(AQUI, "guardia-reglas.json");

/** Lee y compila las reglas web. Una regla rota se salta y se anota en `errores`. */
export function cargarReglasWeb(ruta = rutaReglas()) {
  const errores = [];
  let crudo;
  try {
    crudo = JSON.parse(fs.readFileSync(ruta, "utf8"));
  } catch (e) {
    return { reglas: [], errores: [`no se pudo leer ${ruta}: ${e.message}`] };
  }
  const lista = Array.isArray(crudo?.web?.negar_siempre) ? crudo.web.negar_siempre : [];
  const reglas = lista.flatMap((r, k) => {
    const donde = `web.negar_siempre[${k}]${r?.id ? ` (${r.id})` : ""}`;
    if (!r || typeof r.patron !== "string") { errores.push(`${donde}: falta patron`); return []; }
    try { return [{ id: String(r.id ?? `web-${k}`), re: new RegExp(r.patron, "i"), motivo: String(r.motivo ?? "") }]; }
    catch (e) { errores.push(`${donde}: regex inválida: ${e.message}`); return []; }
  });
  return { reglas, errores };
}

/** Decide con una URL: { decision: "pasa" | "niega", regla, motivo }. */
export function decidirUrl(url, reglas) {
  const u = String(url ?? "").trim();
  if (!u) return { decision: "pasa", motivo: null };
  const r = reglas.find((x) => x.re.test(u));
  if (!r) return { decision: "pasa", motivo: null };
  return { decision: "niega", regla: r.id, motivo: `guardia web de Replica Architect [${r.id}]: ${r.motivo}` };
}

/** Decide con un evento del hook. Solo mira WebFetch; cualquier otra herramienta pasa. */
export function decidirWeb(entrada, { reglas = cargarReglasWeb().reglas } = {}) {
  if (entrada?.tool_name !== "WebFetch") return { decision: "pasa", motivo: null };
  return decidirUrl(entrada?.tool_input?.url, reglas);
}

async function leerStdin() {
  let datos = "";
  for await (const trozo of process.stdin) datos += trozo;
  return datos;
}

async function principal(argv) {
  if (argv.includes("--help") || argv.includes("-h")) { console.log(AYUDA); return 0; }
  const { reglas, errores } = cargarReglasWeb();
  for (const e of errores) console.error(`guardia-web: ${e}`);
  const i = argv.indexOf("--probar");
  if (i !== -1) {
    const url = argv[i + 1];
    if (!url) { console.error("Error: --probar necesita una dirección"); return 2; }
    const r = decidirUrl(url, reglas);
    console.log(r.decision === "pasa" ? `Pasa: ${url}` : `Se niega: ${r.motivo}`);
    return r.decision === "pasa" ? 0 : 1;
  }
  if (argv.length) { console.error(`Error: no conozco «${argv[0]}». Mira --help`); return 2; }
  let entrada;
  try { entrada = JSON.parse(await leerStdin()); } catch { return 0; } // sin evento legible no hay nada que frenar
  const r = decidirWeb(entrada, { reglas });
  if (r.decision === "niega") {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: r.motivo } }) + "\n");
  }
  return 0;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) principal(process.argv.slice(2)).then((c) => { process.exitCode = c; });
