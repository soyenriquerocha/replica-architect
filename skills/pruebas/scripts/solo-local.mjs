#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// solo-local.mjs — candado de dominio de las pruebas: revisa que las pruebas automáticas de la app solo apunten a la
// compu (localhost) o a un dominio propio aprobado. Un dominio de la original es error: a la original no se le
// corren robots. Solo lee archivos; no abre ninguna dirección.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AYUDA = `solo-local.mjs — revisa que las pruebas solo apunten a la compu o a tu dominio

Uso:
  node solo-local.mjs
  Opciones: --proyecto <dir> (por defecto la carpeta actual) · --expediente <dir> (por defecto trabajo/expediente)
            --app <dir> (por defecto carpeta_app de ruta.json, o clon) · --permitir <host> (se puede repetir o
            separar con comas) · --suave (un host ajeno solo avisa; para explorar, nunca en la compuerta) · --json
            · --help

Revisa playwright.config.*, cypress.config.*, las carpetas e2e/ y tests/, y los archivos *.spec.* y *.test.*.
Permitidos: localhost, 127.0.0.1, [::1], 0.0.0.0, los dominios de marca.json → propia.dominios, --permitir y una
lista corta de hosts que no son sitios a probar (w3.org, schema.org, dominios reservados .test/.example/.invalid,
la documentación de Playwright y Cypress que traen sus archivos de configuración).
Error: un dominio de marca.json → evitar.dominios, cualquier otro host, marca.json sin evitar.dominios (sin el
dominio de la original no hay con qué comparar), o un baseURL/baseUrl que no está escrito tal cual (por ejemplo
process.env.BASE_URL) o un goto()/visit() con una variable del entorno: no se puede comprobar, fija
http://localhost:PUERTO. Un goto() con otra variable es aviso. Con --suave, el host ajeno y lo que no se puede
comprobar bajan a aviso.
Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// Direcciones que siempre son la propia compu.
export const LOCALES = ["localhost", "127.0.0.1", "[::1]", "::1", "0.0.0.0"];
// Hosts que aparecen en archivos de prueba sin que la prueba los visite: espacios de nombres (el «xmlns» de un SVG,
// los esquemas de datos estructurados) y la documentación que Playwright y Cypress dejan en un comentario de su
// archivo de configuración. Corta a propósito: todo lo demás es error hasta que la persona lo apruebe con --permitir.
export const INOCUOS = ["w3.org", "schema.org", "json-schema.org", "playwright.dev", "docs.cypress.io", "on.cypress.io"];
// Dominios de nivel superior reservados (RFC 2606/6761): nunca llegan a un sitio real.
const TLD_RESERVADOS = [".test", ".example", ".invalid", ".localhost"];
const CARPETAS_SALTADAS = new Set(["node_modules", ".git", ".next", ".expo", ".vercel", ".turbo", "dist", "build", "out", "coverage", ".cache"]);
const CARPETAS_DE_PRUEBA = new Set(["e2e", "tests", "test", "pruebas"]);
const MAX_BYTES = 1.5 * 1024 * 1024;

export const esArchivoDePrueba = (rel) => {
  const partes = rel.split(/[\\/]/);
  const base = partes[partes.length - 1];
  return /^(playwright|cypress)\.config\.[cm]?[jt]s$/.test(base) || /\.(spec|test)\.[cm]?[jt]sx?$/.test(base) || partes.slice(0, -1).some((p) => CARPETAS_DE_PRUEBA.has(p));
};

/** Hosts de las direcciones http(s) de un texto. */
export function hostsDe(texto) {
  const hosts = [];
  for (const m of String(texto).matchAll(/https?:\/\/(\[[^\]]+\]|[^\s'"`/:?#)<>]+)/gi)) hosts.push(m[1].toLowerCase());
  return hosts;
}
const coincide = (host, dominio) => {
  const d = dominio.toLowerCase().replace(/^\*\./, "");
  return host === d || host.endsWith("." + d);
};
const sinFalta = (lista) => (Array.isArray(lista) ? lista : []).filter((x) => typeof x === "string" && x && !x.startsWith("[FALTA"));

export function clasificar(host, { propios = [], evitar = [], permitidos = [] }) {
  if (LOCALES.includes(host)) return "local";
  if (evitar.some((d) => coincide(host, d))) return "original";
  if ([...propios, ...permitidos].some((d) => coincide(host, d))) return "propio";
  if (INOCUOS.some((d) => coincide(host, d)) || TLD_RESERVADOS.some((t) => host.endsWith(t))) return "inocuo";
  return "ajeno";
}

function recorrer(dir, base = dir, salida = []) {
  if (!fs.existsSync(dir)) return salida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!CARPETAS_SALTADAS.has(e.name)) recorrer(ruta, base, salida);
    } else if (e.isFile() && esArchivoDePrueba(path.relative(base, ruta))) salida.push(ruta);
  }
  return salida;
}

// Destinos que no se pueden comprobar leyendo el archivo: un baseURL (Playwright) o baseUrl (Cypress) que no es una
// dirección escrita tal cual, y un goto()/visit() que recibe una variable. Con `baseURL: process.env.BASE_URL` el
// archivo «pasa» pero la prueba corre contra lo que diga la variable, también la original.
const RE_BASE_URL = /\bbase_?url\s*[:=](?!\s*["'`]https?:\/\/)(?!\s*["'`]\/)(?!\s*(?:null|undefined)\b)\s*([^,;}\s][^,;}\n]*)/i;
const RE_VISITA = /\b(?:goto|visit)\((?!\s*["'`][^$])\s*([^)\s][^)\n]*)/;
const RE_DEL_ENTORNO = /process\.env|import\.meta\.env|Cypress\.env|Deno\.env|getenv/;

/** ¿La línea manda las pruebas a un destino que no se ve en el texto? Devuelve { grave, que } o null. */
export function destinoSinComprobar(linea) {
  const sinComentario = linea.replace(/^\s*(?:\/\/|\*|#).*$/, "");
  const base = RE_BASE_URL.exec(sinComentario);
  if (base) return { grave: true, que: `baseURL = ${base[1].trim()}` };
  const visita = RE_VISITA.exec(sinComentario);
  if (visita) return { grave: RE_DEL_ENTORNO.test(visita[1]), que: `${/visit/.test(visita[0]) ? "visit" : "goto"}(${visita[1].trim()})` };
  return null;
}

export function revisarDominios(app, opciones) {
  const errores = [];
  const avisos = [];
  const suave = !!opciones.suave;
  if (!(opciones.evitar ?? []).length) {
    errores.push("marca.json no trae evitar.dominios (o sigue en [FALTA]): sin el dominio de la original no se puede comprobar que las pruebas no la visitan. Escríbelo con la skill marca-propia.");
  }
  const archivos = recorrer(app);
  for (const f of archivos) {
    let texto;
    try {
      if (fs.statSync(f).size > MAX_BYTES) continue;
      texto = fs.readFileSync(f, "utf8");
    } catch {
      continue;
    }
    const rel = path.relative(app, f).split(path.sep).join("/");
    texto.split(/\r?\n/).forEach((linea, i) => {
      const sin = destinoSinComprobar(linea);
      if (sin) {
        const m = `${rel}:${i + 1}: no se puede comprobar a dónde apunta (${sin.que}): fija http://localhost:PUERTO tal cual (o una ruta relativa como "/habitos")`;
        // baseURL o goto() con una variable del entorno: error (aviso con --suave). goto() con otra variable: aviso,
        // porque suele ser una ruta relativa armada en la prueba.
        (sin.grave && !suave ? errores : avisos).push(m);
      }
      for (const host of hostsDe(linea)) {
        const tipo = clasificar(host, opciones);
        if (tipo === "original") errores.push(`${rel}:${i + 1}: apunta a ${host}, un dominio de la original. A la original no se le corren robots: prueba contra localhost`);
        else if (tipo === "ajeno") (suave ? avisos : errores).push(`${rel}:${i + 1}: apunta a ${host}, que no es la compu ni un dominio propio. Prueba contra localhost; si es tuyo, agrégalo a propia.dominios`);
      }
    });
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
  const o = { proyecto: process.cwd(), expediente: null, app: null, permitir: [], suave: false, json: false, help: false };
  const valor = (i, nombre) => {
    if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw usoMal(`${nombre} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--suave") o.suave = true;
    else if (a === "--estricto") o.suave = false; // ya es así por defecto; se acepta para no romper llamadas viejas
    else if (a === "--proyecto") o.proyecto = path.resolve(valor(i++, a));
    else if (a === "--expediente") o.expediente = valor(i++, a);
    else if (a === "--app") o.app = valor(i++, a);
    else if (a === "--permitir") o.permitir.push(...valor(i++, a).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
    else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (o.help) return o;
  o.expediente = path.resolve(o.proyecto, o.expediente ?? path.join("trabajo", "expediente"));
  if (!o.app) {
    o.app = "clon";
    try {
      o.app = JSON.parse(fs.readFileSync(path.join(o.expediente, "ruta.json"), "utf8")).carpeta_app || "clon";
    } catch {
      // sin ruta.json se usa «clon»
    }
  }
  o.app = path.resolve(o.proyecto, o.app);
  if (!fs.existsSync(o.app)) throw usoMal(`no existe la carpeta de la app: ${o.app}`);
  return o;
}

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    let marca = {};
    const rutaMarca = path.join(o.expediente, "marca.json");
    if (fs.existsSync(rutaMarca)) {
      try {
        marca = JSON.parse(fs.readFileSync(rutaMarca, "utf8"));
      } catch (e) {
        throw usoMal(`marca.json no es JSON válido: ${e.message}`);
      }
    }
    const r = revisarDominios(o.app, {
      propios: sinFalta(marca?.propia?.dominios),
      evitar: sinFalta(marca?.evitar?.dominios),
      permitidos: o.permitir,
      suave: o.suave,
    });
    const pasa = r.errores.length === 0;
    if (o.json) process.stdout.write(JSON.stringify({ pasa, ...r }, null, 2) + "\n");
    else {
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      console.log(pasa ? `Pasa (${r.revisados} archivos de prueba revisados).` : "No pasa.");
    }
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`solo-local.mjs: ${e.message}`);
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
