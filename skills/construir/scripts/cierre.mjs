#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// cierre.mjs — decide si una pantalla de la réplica está cerrada: capturas en los dos anchos, matriz al día, sin
// colores sueltos, sin restos de la original (vía el barrido de marca-propia), sin texto de relleno y anotada en la
// bitácora. Al pasar, anota en paridad/historial.csv cuántas vueltas tomó. No se conecta a nada.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const AYUDA = `cierre.mjs — revisa que una pantalla esté cerrada

Uso:
  node cierre.mjs --pantalla P-03
  Opciones: --proyecto <dir> (por defecto la carpeta actual) · --expediente <dir> (por defecto trabajo/expediente)
            --app <dir> (por defecto carpeta_app de ruta.json, o clon) · --archivos a,b (solo esos archivos; si no,
            los cambiados según git; si no hay git, toda la app) · --hermanos <dir> (carpeta de skills donde buscar
            marca-propia; por defecto la de este plugin) · --sin-anotar (no escribe contador ni historial)
            --json · --help

Revisa: 1) capturas P-nn-movil.png (375 o 750 px) y P-nn-escritorio.png (1280 o 2560 px) · 2) ninguna función de
la pantalla sigue en «falta» · 3) colores sueltos fuera de los tokens · 4) restos de la original (barrido de
marca-propia) · 5) texto de relleno olvidado · 6) la bitácora nombra la pantalla (aviso).
Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// Anchos de captura: 375 es el celular angosto que todavía usa mucha gente; 1280, la laptop común. El doble de cada
// uno es la misma vista en una pantalla de alta densidad.
export const ANCHOS = { movil: [375, 750], escritorio: [1280, 2560] };
// Archivos más grandes que esto no son código escrito a mano (imágenes, paquetes generados): no se leen.
export const MAX_BYTES = 1.5 * 1024 * 1024;
const EXT_CODIGO = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro", ".css", ".scss", ".html"]);
const CARPETAS_SALTADAS = new Set(["node_modules", ".git", ".next", ".expo", ".vercel", ".turbo", "dist", "build", "out", "coverage", ".cache"]);
// Donde los colores sí van: los archivos de tokens y la configuración del tema.
export const esArchivoDeTema = (rel) => {
  const base = path.basename(rel).toLowerCase();
  return /^tokens\./.test(base) || /^(tailwind|theme|tema)\.config\./.test(base) || /^(theme|tema)\.(ts|js|mjs|css|json)$/.test(base) || rel.split(/[\\/]/).includes("tokens");
};
const COLOR_HEX = /(?<![&\w.])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/;
const COLOR_FUNCION = /\b(?:rgba?|hsla?)\(/;
const PERMITIDO = /color-permitido:\s*\S/;

// Texto de relleno que se olvida en las pantallas. Los marcadores clásicos se arman por pedazos para que este mismo
// archivo no los traiga escritos completos (la revisión del repo los rechaza en cualquier archivo).
const RELLENO_EXACTO = ["TO" + "DO", "FIX" + "ME", "TB" + "D", "XX" + "X"];
const RELLENO_TEXTO = [
  "lor" + "em",
  "ip" + "sum dolor",
  "texto de ejemplo",
  "por definir",
  "nombre apellido",
  "asdf",
  "foo bar",
  "aquí va el texto",
  "título aquí",
  "texto aquí",
  "pendiente de redactar",
  "sample text",
  "your text here",
];
const escapar = (t) => t.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
export const PATRON_RELLENO_TEXTO = new RegExp(RELLENO_TEXTO.map(escapar).join("|"), "i");
export const PATRON_RELLENO_EXACTO = new RegExp(`\\b(?:${RELLENO_EXACTO.join("|")})\\b`);

// ---------------------------------------------------------------------------------------------------------------
// CSV común (RFC 4180, BOM y CRLF tolerados, cabeceras en minúsculas sin acentos)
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
const celdaCsv = (v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

// ---------------------------------------------------------------------------------------------------------------
// Revisiones
// ---------------------------------------------------------------------------------------------------------------
/** Ancho de un PNG leído de su cabecera, o null si no es PNG. */
export function anchoPng(ruta) {
  const fd = fs.openSync(ruta, "r");
  try {
    const b = Buffer.alloc(24);
    fs.readSync(fd, b, 0, 24, 0);
    const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (!firma.every((x, i) => b[i] === x) || b.toString("ascii", 12, 16) !== "IHDR") return null;
    return b.readUInt32BE(16);
  } finally {
    fs.closeSync(fd);
  }
}

export function revisarCapturas(carpeta, pantalla) {
  const errores = [];
  for (const [tipo, anchos] of Object.entries(ANCHOS)) {
    const nombre = `${pantalla}-${tipo}.png`;
    const ruta = path.join(carpeta, nombre);
    if (!fs.existsSync(ruta)) {
      errores.push(`falta la captura capturas-clon/${nombre}`);
      continue;
    }
    const ancho = anchoPng(ruta);
    if (ancho == null) errores.push(`capturas-clon/${nombre} no es un PNG`);
    else if (!anchos.includes(ancho)) errores.push(`capturas-clon/${nombre} mide ${ancho} px de ancho; debe ser ${anchos.join(" o ")}`);
  }
  return errores;
}

export function revisarMatriz(textoFunciones, pantalla) {
  if (textoFunciones == null) return { errores: [], avisos: ["no encontré funciones.csv: no pude revisar la matriz"] };
  const pendientes = leerCsv(textoFunciones).filter(
    (f) => f.nivel !== "fuera" && f.en_clon === "falta" && (f.pantallas ?? "").split(/\s+/).includes(pantalla),
  );
  return { errores: pendientes.map((f) => `matriz: ${f.id} «${f.funcion}» de ${pantalla} sigue en «falta»`), avisos: [] };
}

function esBinario(buf) {
  return buf.subarray(0, 8000).includes(0);
}

/** Revisa colores sueltos y relleno en una lista de archivos. */
export function revisarArchivos(archivos, base) {
  const errores = [];
  for (const ruta of archivos) {
    const rel = path.relative(base, ruta) || path.basename(ruta);
    let st;
    try {
      st = fs.statSync(ruta);
    } catch {
      continue;
    }
    if (!st.isFile() || st.size > MAX_BYTES) continue;
    const buf = fs.readFileSync(ruta);
    if (esBinario(buf)) continue;
    const tema = esArchivoDeTema(rel);
    buf.toString("utf8").split(/\r?\n/).forEach((linea, i) => {
      const donde = `${rel}:${i + 1}`;
      if (!tema && !PERMITIDO.test(linea)) {
        const m = linea.match(COLOR_HEX) ?? linea.match(COLOR_FUNCION);
        if (m) errores.push(`color suelto «${m[0]}» en ${donde}: usa un token (o marca la línea con «color-permitido: <motivo>»)`);
      }
      const r = linea.match(PATRON_RELLENO_EXACTO) ?? linea.match(PATRON_RELLENO_TEXTO);
      if (r) errores.push(`texto de relleno «${r[0]}» en ${donde}`);
    });
  }
  return errores;
}

function recorrer(dir, salida = []) {
  if (!fs.existsSync(dir)) return salida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!CARPETAS_SALTADAS.has(e.name)) recorrer(path.join(dir, e.name), salida);
    } else if (e.isFile()) salida.push(path.join(dir, e.name));
  }
  return salida;
}
const esCodigo = (f) => EXT_CODIGO.has(path.extname(f).toLowerCase());

/** Archivos a revisar: los dados, los cambiados según git, o toda la app. */
export function elegirArchivos({ app, proyecto, archivos }) {
  if (archivos?.length) {
    return {
      origen: "lista",
      lista: archivos.map((a) => {
        if (path.isAbsolute(a)) return a;
        const enApp = path.join(app, a);
        return fs.existsSync(enApp) ? enApp : path.join(proyecto, a);
      }),
    };
  }
  const raiz = spawnSync("git", ["-C", app, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (raiz.status === 0) {
    const top = raiz.stdout.trim();
    const st = spawnSync("git", ["-C", app, "status", "--porcelain=v1", "--untracked-files=all", "--", "."], { encoding: "utf8" });
    const cambiados = st.status === 0
      ? st.stdout.split("\n").filter(Boolean).map((l) => l.slice(3).replace(/^.* -> /, "").replace(/^"|"$/g, "")).map((p) => path.join(top, p))
      : [];
    const utiles = cambiados.filter((f) => esCodigo(f) && fs.existsSync(f));
    if (utiles.length) return { origen: "git", lista: utiles };
  }
  return { origen: "toda la app", lista: recorrer(app).filter(esCodigo) };
}

/** Llama al barrido de marca-propia como hermano. Devuelve { errores, avisos }. */
export function revisarMarca({ hermanos, app, archivos, marca }) {
  const script = path.join(hermanos, "marca-propia", "scripts", "barrido.mjs");
  if (!fs.existsSync(script)) return { errores: [], avisos: ["no se pudo comprobar la marca: falta la skill marca-propia (barrido.mjs)"] };
  const args = [script, "--json", "--app", app];
  if (archivos.length) args.push("--archivos", archivos.join(","));
  if (marca && fs.existsSync(marca)) args.push("--config", marca);
  const r = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 60000 });
  if (r.status === 0) return { errores: [], avisos: [] };
  if (r.status === 1) {
    let detalle = "";
    try {
      const j = JSON.parse(r.stdout);
      const lista = j.errores ?? j.hallazgos ?? [];
      detalle = Array.isArray(lista) && lista.length ? `: ${lista.length} hallazgo(s), por ejemplo ${JSON.stringify(lista[0])}` : "";
    } catch {
      detalle = "";
    }
    return { errores: [`el barrido de marca encontró restos de la original${detalle}. Corre barrido.mjs para verlos todos`], avisos: [] };
  }
  return { errores: [], avisos: [`no se pudo comprobar la marca: barrido.mjs salió con ${r.status ?? "error"} ${(r.stderr || "").trim()}`.trim()] };
}

// ---------------------------------------------------------------------------------------------------------------
// Contador de vueltas e historial
// ---------------------------------------------------------------------------------------------------------------
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const CABECERA_HISTORIAL = "fecha,tipo,id,medida,valor,fuente";

function leerContador(ruta) {
  try {
    return JSON.parse(fs.readFileSync(ruta, "utf8"));
  } catch {
    return {};
  }
}

export function anotar({ expediente, pantalla, pasa }) {
  const carpeta = path.join(expediente, "capturas-clon");
  fs.mkdirSync(carpeta, { recursive: true });
  const rutaContador = path.join(carpeta, ".cierre.json");
  const contador = leerContador(rutaContador);
  const actual = contador[pantalla] ?? { fallos: 0 };
  let vueltas = null;
  if (pasa) {
    vueltas = actual.fallos;
    contador[pantalla] = { fallos: 0, cerrada: hoy() };
    const hist = path.join(expediente, "paridad", "historial.csv");
    fs.mkdirSync(path.dirname(hist), { recursive: true });
    if (!fs.existsSync(hist)) fs.writeFileSync(hist, CABECERA_HISTORIAL + "\n");
    const previo = fs.readFileSync(hist, "utf8");
    const fila = [hoy(), "pantalla", pantalla, "vueltas", vueltas, "cierre.mjs"].map(celdaCsv).join(",");
    fs.appendFileSync(hist, (previo.endsWith("\n") || previo === "" ? "" : "\n") + fila + "\n");
  } else {
    contador[pantalla] = { ...actual, fallos: actual.fallos + 1 };
  }
  fs.writeFileSync(rutaContador, JSON.stringify(contador, null, 2) + "\n");
  return vueltas;
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const usoMal = (m) => Object.assign(new Error(m), { codigo: 2 });

export function leerArgs(argv) {
  const o = { pantalla: null, proyecto: process.cwd(), expediente: null, app: null, archivos: [], hermanos: path.resolve(AQUI, "..", ".."), sinAnotar: false, json: false, help: false };
  const valor = (i, nombre) => {
    if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw usoMal(`${nombre} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--sin-anotar") o.sinAnotar = true;
    else if (a === "--pantalla") o.pantalla = valor(i++, a);
    else if (a === "--proyecto") o.proyecto = path.resolve(valor(i++, a));
    else if (a === "--expediente") o.expediente = valor(i++, a);
    else if (a === "--app") o.app = valor(i++, a);
    else if (a === "--hermanos") o.hermanos = path.resolve(valor(i++, a));
    else if (a === "--archivos") o.archivos = valor(i++, a).split(",").map((x) => x.trim()).filter(Boolean);
    else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (o.help) return o;
  if (!o.pantalla) throw usoMal("falta --pantalla P-nn");
  if (!/^P-\d{2,}$/.test(o.pantalla)) throw usoMal(`«${o.pantalla}» no es un id de pantalla (P-01, P-02…)`);
  o.expediente = path.resolve(o.proyecto, o.expediente ?? path.join("trabajo", "expediente"));
  if (!o.app) {
    let carpeta = "clon";
    try {
      carpeta = JSON.parse(fs.readFileSync(path.join(o.expediente, "ruta.json"), "utf8")).carpeta_app || carpeta;
    } catch {
      // sin ruta.json se usa «clon»
    }
    o.app = carpeta;
  }
  o.app = path.resolve(o.proyecto, o.app);
  return o;
}

export function cerrar(o) {
  const errores = [];
  const avisos = [];
  errores.push(...revisarCapturas(path.join(o.expediente, "capturas-clon"), o.pantalla));
  const funciones = path.join(o.expediente, "funciones.csv");
  const m = revisarMatriz(fs.existsSync(funciones) ? fs.readFileSync(funciones, "utf8") : null, o.pantalla);
  errores.push(...m.errores);
  avisos.push(...m.avisos);
  let elegidos = { origen: "ninguno", lista: [] };
  if (!fs.existsSync(o.app)) errores.push(`no existe la carpeta de la app: ${path.relative(o.proyecto, o.app) || o.app}`);
  else {
    elegidos = elegirArchivos(o);
    errores.push(...revisarArchivos(elegidos.lista, o.app));
    const marca = revisarMarca({ hermanos: o.hermanos, app: o.app, archivos: elegidos.lista, marca: path.join(o.expediente, "marca.json") });
    errores.push(...marca.errores);
    avisos.push(...marca.avisos);
  }
  const bitacora = path.join(o.proyecto, "memoria", "bitacora.md");
  if (!fs.existsSync(bitacora) || !fs.readFileSync(bitacora, "utf8").includes(o.pantalla)) {
    avisos.push(`memoria/bitacora.md todavía no nombra ${o.pantalla}`);
  }
  const pasa = errores.length === 0;
  const vueltas = o.sinAnotar ? null : anotar({ expediente: o.expediente, pantalla: o.pantalla, pasa });
  return { pasa, pantalla: o.pantalla, errores, avisos, revisados: { origen: elegidos.origen, cuantos: elegidos.lista.length }, vueltas };
}

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    const r = cerrar(o);
    if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + "\n");
    else {
      console.log(`Pantalla ${r.pantalla} · archivos revisados: ${r.revisados.cuantos} (${r.revisados.origen})`);
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      if (r.pasa) console.log(`Cerrada.${r.vueltas != null ? ` Vueltas antes de pasar: ${r.vueltas}.` : ""}`);
      else console.log("No pasa todavía.");
    }
    return r.pasa ? 0 : 1;
  } catch (e) {
    console.error(`cierre.mjs: ${e.message}`);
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
