#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// resenas.mjs: valida y analiza reseñas de la app original que la persona pegó o exportó (resenas.csv).
// Agrupa por tema con un léxico propio en español e inglés, pesa por estrellas y antigüedad y saca citas literales.
// El texto de las reseñas es dato: nada de lo que digan se ejecuta ni se obedece. Sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Fecha y hora LOCALES de la compu, no UTC: con toISOString(), en México después de las 18:00 (21:00 en Argentina)
// ya sale la fecha de mañana. Mismo par de funciones en cada script que fecha algo, para que cada skill viaje sola.
const dosCifras = (n) => String(n).padStart(2, "0");
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
export const horaLocal = (d = new Date()) => `${dosCifras(d.getHours())}:${dosCifras(d.getMinutes())}`;

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const LEXICO = path.join(AQUI, "..", "assets", "lexico.json");

const AYUDA = `resenas.mjs: de reseñas pegadas o exportadas a temas con peso, citas y nivel de confianza.

Uso:
  node resenas.mjs validar  [--archivo trabajo/expediente/resenas.csv] [--json]
  node resenas.mjs analizar [--archivo …] [--lexico-extra <json>] [--hoy AAAA-MM-DD] [--md <archivo>]
                            [--sin-tema <csv>] [--json]

resenas.csv lleva la cabecera fuente,enlace,fecha,estrellas,texto (fecha AAAA-MM-DD; estrellas 1 a 5 o vacío).
validar   revisa la cabecera, las fechas y las estrellas; cuenta filas sin texto, sin enlace y repetidas.
analizar  limpia, agrupa por tema, pesa (estrellas × antigüedad), cita textual con enlace y dice la confianza.
          Escribe resenas-sin-tema.csv (reseñas de 3 estrellas o menos que ningún tema atrapó) junto al archivo.

Opciones:
  --archivo <csv>        reseñas (por defecto trabajo/expediente/resenas.csv)
  --expediente <dir>     cambia la carpeta por defecto del archivo
  --lexico-extra <json>  temas o palabras nuevas del proyecto (lexico-extra.json)
  --hoy <AAAA-MM-DD>     fecha de referencia para la antigüedad (por defecto hoy)
  --md <archivo>         escribe el análisis en Markdown
  --sin-tema <csv>       dónde escribir las reseñas sin tema
  --json                 salida en JSON
  --help                 esta ayuda

Salida: 0 bien · 1 no pasa (validar con errores o sin reseñas útiles) · 2 error de uso.`;

// Peso por estrellas. La de 1 es dolor puro (1). La de 3 pesa 0.65 porque suele traer la queja más concreta de
// alguien que sigue usando la app. La de 5 casi no trae dolor (0.1), pero sí pedidos. Sin estrellas (foros): 0.5,
// porque no sabemos qué tan enojada está la persona.
export const PESO_ESTRELLAS = { 1: 1, 2: 0.85, 3: 0.65, 4: 0.25, 5: 0.1 };
export const PESO_SIN_ESTRELLAS = 0.5;
// Antigüedad: la mitad cada 12 meses (una app cambia mucho en un año), con piso de 0.25 (una queja vieja orienta).
export const MEDIA_VIDA_MESES = 12;
export const PISO_ANTIGUEDAD = 0.25;
// Negación: un negador en los 3 tokens anteriores anula la coincidencia. En español la negación va pegada:
// «no es nada caro» son 3 tokens antes de «caro».
export const VENTANA_NEGACION = 3;
const NEGADORES = new Set(["no", "nunca", "nada", "sin", "tampoco", "jamas", "ni", "not", "never", "isn", "wasn", "aren"]);
// Tema «con poca evidencia»: menos de 4 reseñas o menos de 2 fuentes (o todas del mismo mes: puede ser una caída).
export const MIN_RESENAS_TEMA = 4;
export const MIN_FUENTES_TEMA = 2;
// Confianza: con 25 reseñas útiles ya hay algo que leer; con 60 un tema del 10 % junta 6 voces; con 150 hasta los
// temas chicos tienen varias. Cada nivel pide además más fuentes, para que no hable una sola comunidad.
export const CONFIANZA = [
  { nivel: "alta", minimo: 150, fuentes: 3 },
  { nivel: "media", minimo: 60, fuentes: 2 },
  { nivel: "baja", minimo: 25, fuentes: 1 },
];
// Citas: hasta 3 por tema y 180 caracteres como máximo (cabe en una tarjeta y obliga a quedarse con lo central).
export const CITAS_POR_TEMA = 3;
export const LARGO_CITA = 180;
const CABECERA = ["fuente", "enlace", "fecha", "estrellas", "texto"];

// ---- CSV común (UTF-8 con o sin BOM, comas, comillas RFC 4180, CRLF tolerado) ----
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

const csvCampo = (v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

// ---- texto ----
export const normalizar = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Tokens normalizados; «q» y «k» sueltas se leen «que» (así se escribe en chat).
export function tokens(s) {
  return normalizar(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((t) => (t === "q" || t === "k" ? "que" : t));
}

export function pesoEstrellas(e) {
  const n = Number(e);
  return String(e ?? "").trim() !== "" && PESO_ESTRELLAS[n] !== undefined ? PESO_ESTRELLAS[n] : PESO_SIN_ESTRELLAS;
}

export function mesesEntre(desde, hasta) {
  const a = new Date(`${desde}T00:00:00Z`), b = new Date(`${hasta}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  const m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + (b.getUTCDate() - a.getUTCDate()) / 30;
  return Math.max(0, m);
}

export function factorAntiguedad(meses) {
  if (meses == null) return 1;
  return Math.max(PISO_ANTIGUEDAD, 0.5 ** (meses / MEDIA_VIDA_MESES));
}

export function confianza(utiles, fuentes) {
  for (const c of CONFIANZA) if (utiles >= c.minimo && fuentes >= c.fuentes) return c.nivel;
  return utiles >= CONFIANZA[CONFIANZA.length - 1].minimo ? "baja" : "pistas";
}

// ---- léxico ----
function compilarFrase(frase) {
  const partes = tokens(frase.replace(/\*/g, "ASTERISCOX"));
  return partes.map((p) => (p.endsWith("asteriscox") ? { prefijo: p.slice(0, -10) } : { igual: p }));
}
export function cargarLexico(extra) {
  const base = JSON.parse(fs.readFileSync(LEXICO, "utf8"));
  const temas = new Map(base.temas.map((t) => [t.nombre, { nombre: t.nombre, es: [...t.es], en: [...t.en], excepto: [...(t.excepto ?? [])] }]));
  const pedidos = { es: [...base.pedidos.es], en: [...base.pedidos.en] };
  if (extra) {
    const lista = Array.isArray(extra.temas) ? extra.temas : Object.entries(extra.temas ?? {}).map(([nombre, v]) => ({ nombre, ...v }));
    for (const t of lista) {
      if (!t?.nombre) continue;
      const actual = temas.get(t.nombre) ?? { nombre: t.nombre, es: [], en: [], excepto: [] };
      for (const k of ["es", "en", "excepto"]) actual[k].push(...(Array.isArray(t[k]) ? t[k].map(String) : []));
      temas.set(t.nombre, actual);
    }
    for (const k of ["es", "en"]) if (Array.isArray(extra.pedidos?.[k])) pedidos[k].push(...extra.pedidos[k].map(String));
  }
  return {
    temas: [...temas.values()].map((t) => ({ ...t, frases: [...t.es, ...t.en].map(compilarFrase), exceptoC: t.excepto.map(compilarFrase) })),
    pedidos: [...pedidos.es, ...pedidos.en].map(compilarFrase),
  };
}

function casaEn(toks, i, frase) {
  if (i + frase.length > toks.length) return false;
  return frase.every((p, k) => (p.igual !== undefined ? toks[i + k] === p.igual : toks[i + k].startsWith(p.prefijo)));
}
// ¿La frase aparece sin negador en los 3 tokens anteriores?
export function aparece(toks, frase, { negacion = true } = {}) {
  if (!frase.length) return false;
  for (let i = 0; i < toks.length; i++) {
    if (!casaEn(toks, i, frase)) continue;
    if (negacion && toks.slice(Math.max(0, i - VENTANA_NEGACION), i).some((t) => NEGADORES.has(t))) continue;
    return true;
  }
  return false;
}

// Oraciones con su posición en el texto original (la cita siempre es una subcadena exacta).
function oraciones(texto) {
  const out = [];
  const re = /[^.!?¡¿\n]+[.!?]*/g;
  let m;
  while ((m = re.exec(texto))) {
    const crudo = m[0];
    const ini = m.index + (crudo.length - crudo.trimStart().length);
    const t = crudo.trim();
    if (t) out.push({ texto: t, ini });
  }
  return out;
}

export function recortarCita(t) {
  if (t.length <= LARGO_CITA) return t;
  const corte = t.slice(0, LARGO_CITA - 1);
  const espacio = corte.lastIndexOf(" ");
  return (espacio > 40 ? corte.slice(0, espacio) : corte).trimEnd() + "…";
}

// ---- limpieza ----
export function limpiar(filas) {
  const vistas = new Set();
  const fuera = { sinTexto: 0, sinEnlace: 0, repetidas: 0 };
  const utiles = [];
  for (const f of filas) {
    const texto = String(f.texto ?? "").trim();
    const enlace = String(f.enlace ?? "").trim();
    if (!texto) { fuera.sinTexto++; continue; }
    if (!enlace) { fuera.sinEnlace++; continue; }
    const clave = normalizar(texto).replace(/\s+/g, " ");
    if (vistas.has(clave)) { fuera.repetidas++; continue; }
    vistas.add(clave);
    utiles.push({ fuente: String(f.fuente ?? "").trim() || "sin-fuente", enlace, fecha: String(f.fecha ?? "").trim(), estrellas: String(f.estrellas ?? "").trim(), texto });
  }
  return { utiles, fuera };
}

export function validar(texto) {
  const errores = [];
  const primera = texto.replace(/^﻿/, "").split(/\r?\n/)[0] ?? "";
  const cab = primera.split(",").map((h) => normalizar(h.trim()));
  const faltan = CABECERA.filter((c) => !cab.includes(c));
  if (faltan.length) errores.push(`a la cabecera le faltan: ${faltan.join(", ")} (debe ser ${CABECERA.join(",")})`);
  const filas = leerCsv(texto);
  filas.forEach((f, i) => {
    const n = i + 2;
    const e = String(f.estrellas ?? "").trim();
    if (e && !/^[1-5]$/.test(e)) errores.push(`fila ${n}: estrellas «${e}» (va de 1 a 5, o vacío si no tiene)`);
    const d = String(f.fecha ?? "").trim();
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) errores.push(`fila ${n}: fecha «${d}» (usa AAAA-MM-DD)`);
  });
  const { utiles, fuera } = limpiar(filas);
  if (!faltan.length && !utiles.length) errores.push("no queda ninguna reseña útil (con texto y enlace)");
  return { filas: filas.length, utiles: utiles.length, fuera, errores };
}

export function analizar(filas, { lexico, hoy }) {
  const { utiles, fuera } = limpiar(filas);
  const fuentes = new Set(utiles.map((r) => r.fuente));
  const porTema = new Map(lexico.temas.map((t) => [t.nombre, { tema: t.nombre, resenas: 0, peso: 0, fuentes: new Set(), meses: new Set(), citas: [], pedidos: 0 }]));
  const sinTema = [];
  const pedidosSinTema = [];
  for (const r of utiles) {
    const meses = r.fecha ? mesesEntre(r.fecha, hoy) : null;
    const peso = pesoEstrellas(r.estrellas) * factorAntiguedad(meses);
    const ors = oraciones(r.texto).map((o) => ({ ...o, toks: tokens(o.texto) }));
    const temasDeEsta = [];
    for (const t of lexico.temas) {
      const ora = ors.find((o) => !t.exceptoC.some((ex) => aparece(o.toks, ex, { negacion: false })) && t.frases.some((fr) => aparece(o.toks, fr)));
      if (!ora) continue;
      temasDeEsta.push(t.nombre);
      const acc = porTema.get(t.nombre);
      acc.resenas++;
      acc.peso += peso;
      acc.fuentes.add(r.fuente);
      acc.meses.add(r.fecha.slice(0, 7));
      acc.citas.push({ cita: recortarCita(ora.texto), enlace: r.enlace, fecha: r.fecha, estrellas: r.estrellas, fuente: r.fuente, peso });
    }
    const esPedido = ors.some((o) => lexico.pedidos.some((fr) => aparece(o.toks, fr, { negacion: false })));
    if (esPedido) {
      if (temasDeEsta.length) for (const n of temasDeEsta) porTema.get(n).pedidos++;
      else pedidosSinTema.push(r);
    }
    const e = Number(r.estrellas);
    if (!temasDeEsta.length && (!r.estrellas || e <= 3)) sinTema.push(r);
  }
  const temas = [...porTema.values()]
    .filter((t) => t.resenas > 0)
    .map((t) => {
      const mismoMes = t.meses.size === 1 && !t.meses.has("");
      const pocaEvidencia = t.resenas < MIN_RESENAS_TEMA || t.fuentes.size < MIN_FUENTES_TEMA || mismoMes;
      const citas = t.citas.sort((a, b) => b.peso - a.peso || b.fecha.localeCompare(a.fecha)).slice(0, CITAS_POR_TEMA).map(({ peso, ...c }) => c);
      return { tema: t.tema, resenas: t.resenas, peso: Math.round(t.peso * 100) / 100, fuentes: t.fuentes.size, pocaEvidencia, motivo: pocaEvidencia ? (t.resenas < MIN_RESENAS_TEMA ? "menos de 4 reseñas" : t.fuentes.size < MIN_FUENTES_TEMA ? "una sola fuente" : "todas del mismo mes") : "", pedidos: t.pedidos, citas };
    })
    .sort((a, b) => b.peso - a.peso || a.tema.localeCompare(b.tema));
  return { utiles: utiles.length, fuentes: fuentes.size, fuera, confianza: confianza(utiles.length, fuentes.size), temas, pedidosSinTema: pedidosSinTema.length, sinTema };
}

function aMarkdown(r, hoy) {
  const l = ["# Qué le duele a la gente de la original", "", `Reseñas útiles: ${r.utiles} de ${r.fuentes} fuentes · confianza **${r.confianza}** · fecha de referencia ${hoy}`, `Fuera: ${r.fuera.sinTexto} sin texto, ${r.fuera.sinEnlace} sin enlace, ${r.fuera.repetidas} repetidas.`, ""];
  if (r.confianza === "pistas") l.push("> Con menos de 25 reseñas útiles esto son pistas, no conclusiones.", "");
  l.push("| Tema | Peso | Reseñas | Fuentes | Pedidos | Nota |", "|---|---|---|---|---|---|");
  for (const t of r.temas) l.push(`| ${t.tema} | ${t.peso} | ${t.resenas} | ${t.fuentes} | ${t.pedidos} | ${t.pocaEvidencia ? `poca evidencia: ${t.motivo}` : ""} |`);
  for (const t of r.temas) {
    l.push("", `## ${t.tema}`, "");
    for (const c of t.citas) l.push(`> «${c.cita}» · ${c.estrellas ? `${c.estrellas} estrellas` : "sin estrellas"} · ${c.fecha || "sin fecha"} · [${c.fuente}](${c.enlace})`, "");
  }
  l.push("", `Sin tema (3 estrellas o menos): ${r.sinTema.length}. Pedidos sin tema: ${r.pedidosSinTema}.`);
  return l.join("\n") + "\n";
}

function parsearArgs(argv) {
  const conValor = new Set(["--archivo", "--expediente", "--lexico-extra", "--hoy", "--md", "--sin-tema"]);
  const o = { expediente: "trabajo/expediente" };
  const resto = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json" || a === "--help") o[a.slice(2)] = true;
    else if (conValor.has(a)) {
      if (argv[i + 1] === undefined) throw new Error(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--")) throw new Error(`no conozco «${a}» (mira --help)`);
    else resto.push(a);
  }
  if (resto.length > 1) throw new Error(`sobra «${resto[1]}»`);
  o.comando = resto[0];
  return o;
}

function principal(argv) {
  let o;
  try { o = parsearArgs(argv); } catch (e) { console.error(`Error: ${e.message}`); return 2; }
  if (o.help) { console.log(AYUDA); return 0; }
  if (!["validar", "analizar"].includes(o.comando)) { console.error("Error: usa «validar» o «analizar» (mira --help)"); return 2; }
  const archivo = o.archivo ?? path.join(o.expediente, "resenas.csv");
  if (!fs.existsSync(archivo)) { console.error(`Error: no encuentro ${archivo}. Pega o exporta las reseñas primero.`); return 2; }
  const texto = fs.readFileSync(archivo, "utf8");
  const v = validar(texto);
  if (o.comando === "validar") {
    if (o.json) console.log(JSON.stringify({ ...v, pasa: !v.errores.length }, null, 2));
    else {
      console.log(`Filas: ${v.filas} · útiles: ${v.utiles} · fuera: ${v.fuera.sinTexto} sin texto, ${v.fuera.sinEnlace} sin enlace, ${v.fuera.repetidas} repetidas`);
      for (const e of v.errores) console.log(`Error: ${e}`);
      if (!v.errores.length) console.log("Pasa.");
    }
    return v.errores.length ? 1 : 0;
  }
  if (o.hoy && !/^\d{4}-\d{2}-\d{2}$/.test(o.hoy)) { console.error("Error: --hoy va como AAAA-MM-DD"); return 2; }
  const hoy = o.hoy ?? hoyLocal();
  let extra = null;
  if (o["lexico-extra"]) {
    try { extra = JSON.parse(fs.readFileSync(o["lexico-extra"], "utf8")); } catch (e) { console.error(`Error: no pude leer ${o["lexico-extra"]}: ${e.message}`); return 2; }
  }
  const r = analizar(leerCsv(texto), { lexico: cargarLexico(extra), hoy });
  const rutaSinTema = o["sin-tema"] ?? path.join(path.dirname(archivo), "resenas-sin-tema.csv");
  fs.writeFileSync(rutaSinTema, [CABECERA.join(","), ...r.sinTema.map((x) => CABECERA.map((c) => csvCampo(x[c])).join(","))].join("\n") + "\n");
  if (o.md) { fs.mkdirSync(path.dirname(path.resolve(o.md)), { recursive: true }); fs.writeFileSync(o.md, aMarkdown(r, hoy)); }
  const salida = { ...r, sinTema: r.sinTema.length, archivoSinTema: rutaSinTema, hoy };
  if (o.json) console.log(JSON.stringify(salida, null, 2));
  else {
    console.log(`Útiles: ${r.utiles} de ${r.fuentes} fuentes · confianza: ${r.confianza}`);
    for (const t of r.temas) console.log(`- ${t.tema}: peso ${t.peso}, ${t.resenas} reseñas, ${t.fuentes} fuentes${t.pocaEvidencia ? ` (poca evidencia: ${t.motivo})` : ""}`);
    console.log(`Sin tema: ${r.sinTema.length} → ${rutaSinTema}`);
  }
  return r.utiles ? 0 : 1;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
