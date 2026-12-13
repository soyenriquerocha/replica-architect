#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// ficha.mjs: revisa por código los textos de la ficha para App Store y Google Play antes de mandarlos a revisión:
// largos (como los cuenta cada tienda), reclamos, emojis, palabras gritadas, palabras clave y restos del nombre de la
// original. No sube nada a ninguna tienda. Sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const LIMITES = path.join(AQUI, "..", "assets", "limites.json");

const AYUDA = `ficha.mjs: revisa la ficha de tienda (App Store y Google Play) antes de mandarla.

Uso:
  node ficha.mjs [--archivo trabajo/expediente/lanzamiento/ficha.json] [--config trabajo/expediente/marca.json]
                 [--tienda app_store|google_play] [--json]

ficha.json: { "app_store": { nombre, subtitulo, texto_promocional, palabras_clave, descripcion, novedades },
              "google_play": { titulo, descripcion_corta, descripcion_completa } }
Revisa:
  · largo de cada campo contra assets/limites.json (grafemas como los ve una persona; bytes donde la tienda cuenta
    bytes). Un límite sin verificar sale «s/d» y no se adivina.
  · en campos cortos: reclamos («el mejor», «gratis», «oficial»…), emojis y PALABRAS GRITADAS de 5 letras o más
  · palabras clave: sin espacio tras la coma, sin repetidas (singular y plural cuentan igual), sin las que ya están en
    el nombre o el subtítulo, sin vacías ni huecas
  · que no aparezca el nombre de la original (marca.json → evitar.nombres) y que el tuyo esté en el nombre o título

Opciones:
  --archivo <json>    la ficha (por defecto <expediente>/lanzamiento/ficha.json)
  --config <json>     marca.json (por defecto <expediente>/marca.json; si no está, no revisa nombres y lo dice)
  --expediente <dir>  carpeta del expediente (por defecto trabajo/expediente)
  --limites <json>    otros límites (por defecto los de la skill)
  --tienda <t>        revisa solo app_store o google_play
  --json              salida en JSON
  --help              esta ayuda

Salida: 0 pasa · 1 hay errores · 2 error de uso.`;

// Reclamos que las tiendas suelen rechazar en campos cortos (léxico propio). 15 en español, 11 en inglés.
export const RECLAMOS_ES = ["el mejor", "la mejor", "los mejores", "numero uno", "gratis", "oferta", "garantizado", "garantizada", "oficial", "descuento", "promocion", "rebaja", "lider", "increible", "precio especial"];
export const RECLAMOS_EN = ["best", "number one", "free", "on sale", "guaranteed", "official", "discount", "top rated", "deal", "limited time", "cheapest"];
// Palabras huecas: no ayudan a que te encuentren y gastan espacio de las palabras clave (21, propias).
export const HUECAS = ["app", "aplicacion", "de", "la", "el", "los", "las", "y", "para", "con", "por", "en", "un", "una", "mas", "tu", "mi", "que", "del", "nuevo", "nueva"];
// 5 letras para que pasen siglas cortas como PDF, IVA o CFDI y caiga «GRATIS» o «AHORA».
export const MIN_GRITO = 5;
export const TIENDAS = { app_store: { nombre: "nombre", acompana: ["subtitulo"] }, google_play: { nombre: "titulo", acompana: [] } };

// ---- CSV común (no lo usa este script, pero todos los de la serie lo exportan igual) ----
export function leerCsv(texto) {
  if (texto.charCodeAt(0) === 0xfeff) texto = texto.slice(1);
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  const utiles = filas.filter((f) => f.some((v) => v.trim() !== ""));
  if (!utiles.length) return [];
  const cab = utiles[0].map((h) => h.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""));
  return utiles.slice(1).map((f) => Object.fromEntries(cab.map((h, j) => [h, (f[j] ?? "").trim()])));
}

const segmentador = new Intl.Segmenter("es", { granularity: "grapheme" });
export const largoVisible = (s) => [...segmentador.segment(String(s))].length;
export const largoBytes = (s) => Buffer.byteLength(String(s), "utf8");
export const normalizar = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palabras = (s) => normalizar(s).split(/[^\p{L}\p{N}#]+/u).filter(Boolean);
const valido = (v) => typeof v === "string" && v.trim() !== "" && !v.trim().startsWith("[FALTA");

function tieneFrase(texto, frase) {
  const t = palabras(texto), f = palabras(frase);
  for (let i = 0; i + f.length <= t.length; i++) if (f.every((p, k) => t[i + k] === p)) return true;
  return false;
}
export function reclamosEn(texto) {
  const hallados = [...RECLAMOS_ES, ...RECLAMOS_EN].filter((r) => tieneFrase(texto, r));
  if (/(?:#|n[°º.]?\s?)1\b/i.test(texto)) hallados.push("#1");
  if (/\d+\s?%\s?(?:off|menos|de descuento)/i.test(texto)) hallados.push("% de descuento");
  return hallados;
}
export const emojisEn = (texto) => [...String(texto).matchAll(/\p{Extended_Pictographic}/gu)].map((m) => m[0]);
export function gritosEn(texto, marca = "") {
  const nombreMarca = normalizar(marca);
  return [...String(texto).matchAll(/\p{Lu}{5,}/gu)].map((m) => m[0]).filter((w) => w.length >= MIN_GRITO && normalizar(w) !== nombreMarca);
}
// «metas» y «meta», «hábitos» y «hábito», «canciones» y «canción» cuentan como la misma palabra.
export function raiz(p) {
  const n = normalizar(p).trim();
  if (n.length > 4 && n.endsWith("es")) return n.slice(0, -2);
  if (n.length > 3 && n.endsWith("s")) return n.slice(0, -1);
  return n;
}

export function revisarPalabrasClave(texto, { nombre = "", subtitulo = "" } = {}) {
  const errores = [];
  if (/,\s/.test(texto)) errores.push("hay espacios después de una coma: la tienda los cuenta y no sirven");
  const partes = texto.split(",");
  if (partes.some((p) => !p.trim())) errores.push("hay una palabra clave vacía (dos comas seguidas o coma al final)");
  const enNombre = new Set([...palabras(nombre), ...palabras(subtitulo)].map(raiz));
  const vistas = new Map();
  for (const p of partes.map((x) => x.trim()).filter(Boolean)) {
    const r = raiz(p);
    if (vistas.has(r)) errores.push(`«${p}» repite a «${vistas.get(r)}»`);
    else vistas.set(r, p);
    if (palabras(p).some((w) => enNombre.has(raiz(w)))) errores.push(`«${p}» ya está en el nombre o el subtítulo: la tienda ya la usa`);
    if (palabras(p).every((w) => HUECAS.includes(w))) errores.push(`«${p}» es una palabra hueca: no ayuda a que te encuentren`);
  }
  return errores;
}

async function cargarPatron(marca) {
  const skills = process.env.ARQ_REPLICA_SKILLS ? path.resolve(process.env.ARQ_REPLICA_SKILLS) : path.resolve(AQUI, "..", "..");
  const hermano = path.join(skills, "marca-propia", "scripts", "barrido.mjs");
  if (fs.existsSync(hermano)) {
    try {
      const mod = await import(pathToFileURL(hermano).href);
      if (typeof mod.patronNombre === "function") return { busca: (texto, n) => { const re = mod.patronNombre(n); return !!re && re.test(mod.sinAcentos ? mod.sinAcentos(texto) : normalizar(texto)); }, aviso: null };
    } catch { /* cae a la comparación simple */ }
  }
  return { busca: (texto, n) => normalizar(texto).replace(/[\s_.\-]/g, "").includes(normalizar(n).replace(/[\s_.\-]/g, "")), aviso: "no encontré la skill marca-propia: busqué el nombre de la original con una comparación simple" };
}

export async function revisarFicha(ficha, { limites, marca = null, tienda = null }) {
  const errores = [], avisos = [], sinDato = [], largos = [];
  const evitar = (marca?.evitar?.nombres ?? []).filter(valido);
  const propio = valido(marca?.propia?.nombre) ? marca.propia.nombre : "";
  const patron = marca ? await cargarPatron(marca) : null;
  if (!marca) avisos.push("sin marca.json: no revisé el nombre de la original ni el tuyo");
  else if (patron.aviso) avisos.push(patron.aviso);
  const tiendas = (tienda ? [tienda] : Object.keys(TIENDAS)).filter((t) => ficha[t]);
  if (!tiendas.length) errores.push(tienda ? `la ficha no trae «${tienda}»` : "la ficha no trae app_store ni google_play");
  for (const t of tiendas) {
    const campos = ficha[t];
    const lim = limites[t] ?? {};
    for (const campo of Object.keys(campos)) if (!lim[campo]) avisos.push(`${t}.${campo}: campo desconocido, no lo revisé`);
    for (const [campo, regla] of Object.entries(lim)) {
      const valor = campos[campo];
      const donde = `${t}.${campo}`;
      if (valor === undefined || valor === null || String(valor).trim() === "") { avisos.push(`${donde}: vacío`); continue; }
      const texto = String(valor);
      const largo = regla.unidad === "bytes" ? largoBytes(texto) : largoVisible(texto);
      if (regla.limite == null || !regla.verificado) { sinDato.push(donde); largos.push({ campo: donde, largo, limite: "s/d", fuente: regla.fuente ?? "" }); }
      else {
        largos.push({ campo: donde, largo, limite: regla.limite, unidad: regla.unidad, fuente: regla.fuente });
        if (largo > regla.limite) errores.push(`${donde}: ${largo} ${regla.unidad} de ${regla.limite} (sobran ${largo - regla.limite})`);
      }
      if (regla.corto) {
        for (const r of reclamosEn(texto)) errores.push(`${donde}: «${r}» es un reclamo que la tienda suele rechazar`);
        for (const e of emojisEn(texto)) errores.push(`${donde}: emoji ${e} en un campo corto`);
        for (const g of gritosEn(texto, propio)) errores.push(`${donde}: «${g}» va gritado (mayúsculas)`);
      }
      if (campo === "palabras_clave") for (const e of revisarPalabrasClave(texto, { nombre: campos.nombre, subtitulo: campos.subtitulo })) errores.push(`${donde}: ${e}`);
      for (const n of evitar) if (patron.busca(texto, n)) errores.push(`${donde}: trae el nombre de la original «${n}» (las tiendas lo rechazan)`);
    }
    const campoNombre = TIENDAS[t].nombre;
    if (propio && campos[campoNombre] && !normalizar(campos[campoNombre]).includes(normalizar(propio))) avisos.push(`${t}.${campoNombre}: no trae tu nombre «${propio}»`);
  }
  return { pasa: errores.length === 0, errores, avisos, sinDato, largos };
}

function parsearArgs(argv) {
  const conValor = new Set(["--archivo", "--config", "--expediente", "--limites", "--tienda"]);
  const o = { expediente: "trabajo/expediente" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json" || a === "--help") o[a.slice(2)] = true;
    else if (conValor.has(a)) {
      if (argv[i + 1] === undefined) throw new Error(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else throw new Error(`no conozco «${a}» (mira --help)`);
  }
  return o;
}

async function principal(argv) {
  let o;
  try { o = parsearArgs(argv); } catch (e) { console.error(`Error: ${e.message}`); return 2; }
  if (o.help) { console.log(AYUDA); return 0; }
  if (o.tienda && !TIENDAS[o.tienda]) { console.error("Error: --tienda va con app_store o google_play"); return 2; }
  const archivo = o.archivo ?? path.join(o.expediente, "lanzamiento", "ficha.json");
  const leerJson = (ruta, que) => {
    try { return JSON.parse(fs.readFileSync(ruta, "utf8")); } catch (e) { throw new Error(`no pude leer ${que} ${ruta}: ${e.message}`); }
  };
  let ficha, limites, marca = null;
  try {
    if (!fs.existsSync(archivo)) throw new Error(`no encuentro ${archivo}`);
    ficha = leerJson(archivo, "la ficha");
    limites = leerJson(o.limites ?? LIMITES, "los límites");
    const config = o.config ?? path.join(o.expediente, "marca.json");
    if (o.config && !fs.existsSync(config)) throw new Error(`no encuentro ${config}`);
    if (fs.existsSync(config)) marca = leerJson(config, "marca.json");
  } catch (e) { console.error(`Error: ${e.message}`); return 2; }
  const r = await revisarFicha(ficha, { limites, marca, tienda: o.tienda });
  if (o.json) console.log(JSON.stringify(r, null, 2));
  else {
    for (const l of r.largos) console.log(`${l.campo}: ${l.largo}${l.limite === "s/d" ? " (límite s/d: revisa la ayuda oficial)" : ` de ${l.limite} ${l.unidad}`}`);
    for (const e of r.errores) console.log(`Error: ${e}`);
    for (const a of r.avisos) console.log(`Aviso: ${a}`);
    console.log(r.pasa ? "Pasa." : `No pasa: ${r.errores.length} error(es).`);
  }
  return r.pasa ? 0 : 1;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) principal(process.argv.slice(2)).then((c) => { process.exitCode = c; });
