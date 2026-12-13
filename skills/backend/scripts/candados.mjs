#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// candados.mjs — revisa los candados de seguridad del backend de la réplica: secretos expuestos al navegador,
// variables sin documentar, llaves de servidor en archivos de cliente, tablas sin seguridad por fila, avisos
// entrantes sin firma, .env fuera de git y cobros en modo prueba. NUNCA abre un archivo .env: solo .env.example.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AYUDA = `candados.mjs — revisa los candados de seguridad del backend

Uso:
  node candados.mjs                        revisa la carpeta de la app (carpeta_app de ruta.json, o clon)
  node candados.mjs --app <dir>            revisa otra carpeta
  Opciones: --proyecto <dir> (por defecto la carpeta actual) · --estricto (los avisos cuentan como errores)
            --json · --help

Siete candados:
  1. variable pública (NEXT_PUBLIC_, VITE_, EXPO_PUBLIC_) con nombre de secreto
  2. variable usada en el código que no está en .env.example
  3. llave de servidor nombrada en un archivo de cliente
  4. migraciones con tablas sin seguridad por fila (si la app usa Supabase)
  5. aviso entrante (webhook) sin comprobación de firma
  6. .env sin ignorar en .gitignore, o un .env seguido por git
  7. .env.example sin PAGOS_MODO=prueba o con un valor que parece una llave real
Nunca abre .env ni .env.local: solo .env.example. Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// Prefijos que hacen que la variable llegue al navegador de cualquiera (Next.js, Vite, Expo).
export const PREFIJOS_PUBLICOS = ["NEXT_PUBLIC_", "VITE_", "EXPO_PUBLIC_"];
// Pedazos de nombre que delatan un secreto: con ellos la variable nunca debe ser pública.
export const PEDAZOS_SECRETO = ["SECRET", "SERVICE_ROLE", "PRIVATE", "ACCESS_TOKEN", "WEBHOOK"];
// Variables que pone el entorno (Node, Vite, Vercel) y no hace falta documentar.
const DEL_ENTORNO = new Set(["NODE_ENV", "CI", "PORT", "MODE", "DEV", "PROD", "SSR", "BASE_URL", "VERCEL", "VERCEL_ENV", "VERCEL_URL", "TZ"]);
// Señales de que un aviso entrante comprueba la firma del proveedor antes de creerle.
const SENALES_FIRMA = /signature|firma|constructEvent|verif|hmac|timingSafeEqual|x-signature/i;
// Formas de llaves reales de producción: Stripe (sk_live_, pk_live_, rk_live_), Mercado Pago (APP_USR-) y tokens
// JWT largos (empiezan con eyJ). En .env.example solo van nombres y valores de prueba o vacíos.
const LLAVE_REAL = /\b(?:sk_live_|pk_live_|rk_live_|APP_USR-)\S+|\beyJ[\w-]{20,}/;
const EXT_CODIGO = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro"]);
const CARPETAS_SALTADAS = new Set(["node_modules", ".git", ".next", ".expo", ".vercel", ".turbo", "dist", "build", "out", "coverage", ".cache"]);
const MAX_BYTES = 1.5 * 1024 * 1024;

/** .env, .env.local, .env.production… (todos menos .env.example) no se abren jamás. */
export const esEnvPrivado = (nombre) => /^\.env(\..+)?$/.test(nombre) && nombre !== ".env.example";

function recorrer(dir, salida = []) {
  if (!fs.existsSync(dir)) return salida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!CARPETAS_SALTADAS.has(e.name)) recorrer(ruta, salida);
    } else if (e.isFile() && !esEnvPrivado(e.name)) salida.push(ruta);
  }
  return salida;
}
function leerTexto(ruta) {
  try {
    if (fs.statSync(ruta).size > MAX_BYTES) return null;
    const buf = fs.readFileSync(ruta);
    return buf.subarray(0, 8000).includes(0) ? null : buf.toString("utf8");
  } catch {
    return null;
  }
}

export function leerEnvEjemplo(texto) {
  const vars = new Map();
  for (const linea of String(texto ?? "").split(/\r?\n/)) {
    const m = linea.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/i);
    if (m) vars.set(m[1], m[2].trim().replace(/^["']|["']$/g, ""));
  }
  return vars;
}

const esPublica = (v) => PREFIJOS_PUBLICOS.some((p) => v.startsWith(p));
const pareceSecreto = (v) => PEDAZOS_SECRETO.some((p) => v.toUpperCase().includes(p));
const usaSupabase = (app) => {
  if (fs.existsSync(path.join(app, "supabase"))) return true;
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(app, "package.json"), "utf8"));
    return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).some((d) => d.startsWith("@supabase/"));
  } catch {
    return false;
  }
};
// Una ruta de avisos entrantes: cualquier archivo con «webhook» en la ruta, o «aviso(s)» dentro de una carpeta api/
// (así un componente «AvisoBreve» de la interfaz no cuenta).
export const esRutaDeAvisos = (rel) => /webhook/i.test(rel) || /(^|\/)api\/(.*\/)?avisos?(\/|\.|$)/i.test(rel);
const esCliente = (rel, texto) => /^\s*["']use client["']/m.test(texto) || /(^|\/)(components|componentes)\//.test(rel);

export function revisarCandados(app) {
  const errores = [];
  const avisos = [];
  const archivos = recorrer(app);
  const rel = (f) => path.relative(app, f).split(path.sep).join("/");
  const ejemploRuta = path.join(app, ".env.example");
  const ejemplo = fs.existsSync(ejemploRuta) ? leerEnvEjemplo(fs.readFileSync(ejemploRuta, "utf8")) : null;
  if (!ejemplo) errores.push("falta .env.example en la app: ahí van los nombres de las variables, sin valores reales");

  // 1. Variables públicas con nombre de secreto (en .env.example y en el código)
  const publicasMalas = new Set();
  for (const v of ejemplo?.keys() ?? []) if (esPublica(v) && pareceSecreto(v)) publicasMalas.add(v);

  const usadas = new Map();
  for (const f of archivos) {
    if (!EXT_CODIGO.has(path.extname(f))) continue;
    const texto = leerTexto(f);
    if (texto == null) continue;
    const r = rel(f);
    const nombres = new Set();
    for (const m of texto.matchAll(/\b(?:process\.env|import\.meta\.env)(?:\.([A-Z_][A-Z0-9_]*)|\[\s*["']([A-Z_][A-Z0-9_]*)["']\s*\])/g)) {
      nombres.add(m[1] ?? m[2]);
    }
    for (const n of nombres) {
      if (!usadas.has(n)) usadas.set(n, r);
      if (esPublica(n) && pareceSecreto(n)) publicasMalas.add(n);
    }
    // 3. Llave de servidor en archivo de cliente
    if (esCliente(r, texto)) {
      const nombradas = new Set([...nombres, ...(texto.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) ?? [])]);
      for (const n of nombradas) {
        if (!esPublica(n) && pareceSecreto(n) && /_/.test(n)) errores.push(`candado 3: ${r} es de cliente (se manda al navegador) y nombra la llave de servidor ${n}`);
      }
    }
    // 5. Avisos entrantes sin firma
    if (esRutaDeAvisos(r) && !SENALES_FIRMA.test(texto)) {
      errores.push(`candado 5: ${r} recibe avisos entrantes y no comprueba ninguna firma: cualquiera podría mandarle un «pago aprobado» falso`);
    }
  }
  for (const v of publicasMalas) errores.push(`candado 1: ${v} es pública (llega al navegador) pero su nombre dice que es secreta`);

  // 2. Variables usadas sin documentar
  if (ejemplo) {
    for (const [n, donde] of usadas) {
      if (!DEL_ENTORNO.has(n) && !ejemplo.has(n)) errores.push(`candado 2: ${n} se usa en ${donde} pero no está en .env.example`);
    }
  }

  // 4. Migraciones sin seguridad por fila
  if (usaSupabase(app)) {
    const migraciones = archivos.filter((f) => f.endsWith(".sql") && /(^|\/)(migrations|migraciones)\//.test(rel(f)));
    if (!migraciones.length) avisos.push("candado 4: la app usa Supabase pero no encontré migraciones (.sql en supabase/migrations/)");
    const creadas = new Map();
    const conRls = new Set();
    for (const f of migraciones) {
      const sql = (leerTexto(f) ?? "").replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?((?:"?\w+"?\.)?"?\w+"?)/gi)) {
        creadas.set(m[1].replace(/"/g, "").split(".").pop(), rel(f));
      }
      for (const m of sql.matchAll(/alter\s+table\s+(?:only\s+)?(?:if\s+exists\s+)?((?:"?\w+"?\.)?"?\w+"?)\s+enable\s+row\s+level\s+security/gi)) {
        conRls.add(m[1].replace(/"/g, "").split(".").pop());
      }
    }
    for (const [t, donde] of creadas) if (!conRls.has(t)) errores.push(`candado 4: la tabla ${t} (${donde}) no tiene seguridad por fila: cualquiera con la llave pública la leería entera`);
  }

  // 6. .env fuera de git
  const gitignores = [path.join(app, ".gitignore"), path.join(app, "..", ".gitignore")].filter((g) => fs.existsSync(g));
  const ignora = gitignores.some((g) => fs.readFileSync(g, "utf8").split(/\r?\n/).some((l) => /^\/?\.env(\*|\.\*|\.local)?\s*$/.test(l.trim()) && !l.trim().startsWith("!")));
  if (!ignora) errores.push("candado 6: .gitignore no trae «.env»: un commit distraído subiría tus llaves");
  const git = spawnSync("git", ["-C", app, "ls-files", "--full-name"], { encoding: "utf8" });
  if (git.status === 0) {
    for (const f of git.stdout.split("\n").filter(Boolean)) {
      if (esEnvPrivado(path.basename(f))) errores.push(`candado 6: ${f} está guardado en git; sácalo («git rm --cached ${f}») y cambia las llaves que tenía`);
    }
  }

  // 7. Modo de cobro y llaves reales en .env.example
  if (ejemplo) {
    if (ejemplo.get("PAGOS_MODO") !== "prueba") errores.push("candado 7: .env.example debe traer PAGOS_MODO=prueba hasta el «sí» del despliegue");
    for (const [n, v] of ejemplo) {
      if (LLAVE_REAL.test(v)) errores.push(`candado 7: ${n} en .env.example tiene un valor con forma de llave real; deja solo el nombre`);
    }
  }
  return { errores, avisos, revisados: archivos.length };
}

// ---------------------------------------------------------------------------------------------------------------
// CSV común (RFC 4180, BOM y CRLF tolerados, cabeceras en minúsculas sin acentos). Este script no lee CSV, pero
// trae el mismo lector que los demás y lo exporta: así una sola prueba comprueba que todos leen igual.
// ---------------------------------------------------------------------------------------------------------------
export function filasCsv(texto) {
  const t = String(texto ?? "").replace(/^﻿/, "");
  const filas = [];
  let fila = [];
  let campo = "";
  let enComillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (enComillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') enComillas = false;
      else campo += c;
    } else if (c === '"') enComillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim() !== ""));
}
const normalizarCabecera = (h) => h.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function leerCsv(texto) {
  const [cab = [], ...resto] = filasCsv(texto);
  const claves = cab.map(normalizarCabecera);
  return resto.map((f) => Object.fromEntries(claves.map((k, i) => [k, (f[i] ?? "").trim()])));
}
// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const usoMal = (m) => Object.assign(new Error(m), { codigo: 2 });

export function leerArgs(argv) {
  const o = { proyecto: process.cwd(), app: null, estricto: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--estricto") o.estricto = true;
    else if (a === "--app" || a === "--proyecto") {
      if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw usoMal(`${a} necesita una carpeta`);
      if (a === "--app") o.app = argv[++i];
      else o.proyecto = path.resolve(argv[++i]);
    } else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (o.help) return o;
  if (!o.app) {
    o.app = "clon";
    try {
      o.app = JSON.parse(fs.readFileSync(path.join(o.proyecto, "trabajo", "expediente", "ruta.json"), "utf8")).carpeta_app || "clon";
    } catch {
      // sin ruta.json se usa «clon»
    }
  }
  o.app = path.resolve(o.proyecto, o.app);
  if (!fs.existsSync(o.app) || !fs.statSync(o.app).isDirectory()) throw usoMal(`no existe la carpeta de la app: ${o.app}`);
  return o;
}

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    const r = revisarCandados(o.app);
    const pasa = r.errores.length === 0 && (!o.estricto || r.avisos.length === 0);
    if (o.json) process.stdout.write(JSON.stringify({ pasa, ...r }, null, 2) + "\n");
    else {
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      console.log(pasa ? `Pasa (${r.revisados} archivos revisados).` : "No pasa.");
    }
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`candados.mjs: ${e.message}`);
    return e.codigo ?? 2;
  }
}

const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
};
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) process.exitCode = main(process.argv.slice(2));
