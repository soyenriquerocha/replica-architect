#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// ritmo.mjs — cuánto rinde una semana en tu clon. Lee trabajo/expediente/paridad/historial.csv (lo llenan los scripts
// de cierre, paridad y pruebas; nadie lo edita a mano) y devuelve: pantallas cerradas por semana, mediana de vueltas
// por tipo de pantalla, la curva de paridad y los fallos abiertos por gravedad. Solo proyecta con suficientes puntos.
// Sin red, solo librería estándar. Salida: 0 = ok, 1 = no hay historial que leer, 2 = error de uso.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Una pantalla (o un tipo) «se sale» si queda al menos 20 % arriba o abajo de la mediana. Es la regla 5 de la skill
// evolucionar: en proyectos chicos los números se mueven menos que eso de una semana a otra sin que nada cambie.
export const BANDA = 0.2;
// Mínimo de puntos de paridad para proyectar. Es la regla 4 de evolucionar: con uno o dos puntos cualquier línea es
// suerte; tres es lo mínimo para ver una tendencia sin pedir meses de datos.
export const MIN_PUNTOS = 3;
// Meta de paridad de arranque para la proyección. 85 % deja fuera los detalles que casi nadie usa y obliga a tener lo
// vital y lo esperado; evolucionar puede proponer otra meta con datos del proyecto.
export const META_PARIDAD = 85;
// Palabras que identifican el tipo de pantalla en mapa.md (en el título «### P-03 …» o en una línea «Tipo: …»).
const TIPOS = ["lista", "formulario", "detalle", "tablero"];
const CABECERA = ["fecha", "tipo", "id", "medida", "valor", "fuente"];
const DIA_MS = 24 * 60 * 60 * 1000;

const AYUDA = `ritmo.mjs — cuánto rinde una semana en tu clon.

Uso:
  node ritmo.mjs [--expediente <carpeta>] [--desde AAAA-MM-DD] [--json]

Opciones:
  --expediente <carpeta>  dónde está el expediente (por defecto trabajo/expediente)
  --desde AAAA-MM-DD      ignora las filas anteriores a esa fecha
  --json                  salida en JSON
  --help                  esta ayuda

Lee paridad/historial.csv (fecha,tipo,id,medida,valor,fuente) y, si existe, mapa.md para saber el tipo de cada
pantalla. Marca lo que queda ${BANDA * 100} % arriba o abajo de la mediana y solo proyecta con ${MIN_PUNTOS} o más
puntos de paridad (meta de arranque: ${META_PARIDAD} %).
Salida: 0 = ok, 1 = no hay historial, 2 = error de uso.`;

// CSV común de la serie: UTF-8 (tolera BOM), coma, comillas dobles RFC 4180, CRLF tolerado. Devuelve objetos con las
// cabeceras en minúsculas y sin acentos.
export function leerCsv(texto) {
  const t = String(texto ?? "").replace(/^﻿/, "");
  const filas = [];
  let fila = [];
  let campo = "";
  let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  const utiles = filas.filter((f) => f.some((x) => x.trim() !== ""));
  if (!utiles.length) return [];
  const cab = utiles[0].map((h) => h.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));
  return utiles.slice(1).map((f) => Object.fromEntries(cab.map((h, i) => [h, (f[i] ?? "").trim()])));
}

export function mediana(numeros) {
  const v = numeros.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// «arriba», «abajo» o null según la banda de ±20 % alrededor de la mediana.
export function seSale(valor, med) {
  if (med === null || !Number.isFinite(valor)) return null;
  if (med === 0) return valor > 0 ? "arriba" : null;
  if (valor >= med * (1 + BANDA)) return "arriba";
  if (valor <= med * (1 - BANDA)) return "abajo";
  return null;
}

function numero(x) {
  const n = Number(String(x).replace("%", "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
}

function fechaValida(f) {
  return /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`));
}

// Lunes de la semana de una fecha AAAA-MM-DD (las semanas empiezan en lunes).
export function semanaDe(fecha) {
  const d = new Date(`${fecha}T00:00:00Z`);
  const dia = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - dia * DIA_MS).toISOString().slice(0, 10);
}

// Tipo de cada pantalla según mapa.md: busca una de las palabras de TIPOS en el título o en una línea «Tipo: …».
export function tiposDesdeMapa(texto) {
  const tipos = {};
  let actual = null;
  for (const linea of String(texto ?? "").split(/\r?\n/)) {
    const t = linea.match(/^#{2,4}\s+(P-\d{2,})\b(.*)$/);
    if (t) {
      actual = t[1];
      const enTitulo = TIPOS.find((x) => new RegExp(`\\b${x}\\b`, "i").test(t[2]));
      if (enTitulo) tipos[actual] = enTitulo;
      continue;
    }
    if (/^#{1,4}\s/.test(linea)) { actual = null; continue; }
    const m = actual && linea.match(/tipo\s*:\s*([\p{L}]+)/iu);
    if (m && TIPOS.includes(m[1].toLowerCase()) && !tipos[actual]) tipos[actual] = m[1].toLowerCase();
  }
  return tipos;
}

// Recta de mínimos cuadrados: valor de paridad contra días. Devuelve la pendiente por semana.
function pendienteSemanal(puntos) {
  const xs = puntos.map((p) => Date.parse(`${p.fecha}T00:00:00Z`) / DIA_MS);
  const ys = puntos.map((p) => p.valor);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den === 0 ? 0 : (num / den) * 7;
}

export function analizar(filas, { tipos = {}, desde = null } = {}) {
  const avisos = [];
  const validas = [];
  for (const f of filas) {
    if (!fechaValida(f.fecha)) { avisos.push(`fila ignorada (fecha rara): ${JSON.stringify(f)}`); continue; }
    if (desde && f.fecha < desde) continue;
    validas.push(f);
  }

  // Pantallas: la última fila de cada P-nn manda (si se reabrió y se volvió a cerrar, cuenta la última vez).
  const pantallas = new Map();
  for (const f of validas.filter((x) => x.tipo === "pantalla" && x.medida === "vueltas")) {
    const v = numero(f.valor);
    if (!Number.isFinite(v)) { avisos.push(`vueltas sin número en ${f.id}`); continue; }
    pantallas.set(f.id, { id: f.id, fecha: f.fecha, vueltas: v, tipo: tipos[f.id] || "sin tipo" });
  }
  const lista = [...pantallas.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const porSemana = {};
  for (const p of lista) { const s = semanaDe(p.fecha); porSemana[s] = (porSemana[s] || 0) + 1; }
  const medianaGeneral = mediana(lista.map((p) => p.vueltas));
  const grupos = {};
  for (const p of lista) (grupos[p.tipo] ||= []).push(p.vueltas);
  const porTipo = Object.entries(grupos).map(([tipo, v]) => {
    const med = mediana(v);
    return { tipo, pantallas: v.length, mediana_vueltas: med, se_sale: lista.length >= MIN_PUNTOS ? seSale(med, medianaGeneral) : null };
  });
  const salidas = lista.length >= MIN_PUNTOS
    ? lista.map((p) => ({ ...p, se_sale: seSale(p.vueltas, medianaGeneral) })).filter((p) => p.se_sale)
    : [];

  // Paridad: un punto por fecha (si hay varias el mismo día, la última).
  const porFecha = new Map();
  for (const f of validas.filter((x) => x.tipo === "paridad")) {
    const v = numero(f.valor);
    if (Number.isFinite(v)) porFecha.set(f.fecha, v);
  }
  const curva = [...porFecha.entries()].map(([fecha, valor]) => ({ fecha, valor })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  let proyeccion;
  if (curva.length < MIN_PUNTOS) {
    proyeccion = { puede: false, motivo: `hay ${curva.length} punto(s) de paridad; con menos de ${MIN_PUNTOS} no se proyecta` };
  } else {
    const ultimo = curva[curva.length - 1].valor;
    const ritmo = pendienteSemanal(curva);
    if (ultimo >= META_PARIDAD) proyeccion = { puede: true, semanas: 0, ritmo_semanal: ritmo, motivo: `ya llegaste a ${META_PARIDAD} %` };
    else if (ritmo <= 0) proyeccion = { puede: false, ritmo_semanal: ritmo, motivo: "la paridad no está subiendo: a este ritmo no se llega" };
    else proyeccion = { puede: true, ritmo_semanal: ritmo, semanas: Math.ceil((META_PARIDAD - ultimo) / ritmo) };
  }

  // Fallos abiertos: el último conteo de cada gravedad.
  const fallos = {};
  for (const f of validas.filter((x) => x.tipo === "fallos").sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const v = numero(f.valor);
    if (Number.isFinite(v)) fallos[f.id] = { abiertos: v, fecha: f.fecha };
  }

  return {
    pantallas_cerradas: lista.length,
    por_semana: porSemana,
    mediana_vueltas: medianaGeneral,
    por_tipo: porTipo,
    se_salen: salidas,
    paridad: curva,
    proyeccion,
    fallos_abiertos: fallos,
    avisos,
  };
}

function texto(r, archivo) {
  const l = [`Ritmo de tu clon (fuente: ${archivo})`];
  if (!r.pantallas_cerradas && !r.paridad.length && !Object.keys(r.fallos_abiertos).length) {
    l.push("Todavía no hay datos: el historial está vacío. Cierra una pantalla o corre paridad y vuelve.");
    return l.join("\n");
  }
  l.push(`Pantallas cerradas: ${r.pantallas_cerradas}`);
  for (const [s, n] of Object.entries(r.por_semana)) l.push(`  semana del ${s}: ${n}`);
  if (r.mediana_vueltas !== null) l.push(`Mediana de vueltas por pantalla: ${r.mediana_vueltas}`);
  for (const t of r.por_tipo) l.push(`  ${t.tipo}: ${t.pantallas} pantalla(s), mediana ${t.mediana_vueltas}${t.se_sale ? ` (${t.se_sale} de la mediana)` : ""}`);
  if (r.pantallas_cerradas && r.pantallas_cerradas < MIN_PUNTOS) l.push(`  Con menos de ${MIN_PUNTOS} pantallas no se marca qué se sale.`);
  for (const p of r.se_salen) l.push(`  ${p.id} (${p.tipo}): ${p.vueltas} vueltas, ${p.se_sale} de la mediana`);
  if (r.paridad.length) l.push(`Paridad: ${r.paridad.map((p) => `${p.fecha} ${p.valor} %`).join(" · ")}`);
  if (r.proyeccion.puede && r.proyeccion.semanas > 0) l.push(`A este ritmo (${r.proyeccion.ritmo_semanal.toFixed(1)} puntos por semana) faltan ${r.proyeccion.semanas} semana(s) para ${META_PARIDAD} %.`);
  else l.push(`Proyección: ${r.proyeccion.motivo}.`);
  const g = Object.entries(r.fallos_abiertos);
  if (g.length) l.push(`Fallos abiertos: ${g.map(([k, v]) => `${k} ${v.abiertos} (${v.fecha})`).join(" · ")}`);
  for (const a of r.avisos) l.push(`Aviso: ${a}`);
  return l.join("\n");
}

function main(argv) {
  const op = { expediente: "trabajo/expediente", desde: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") { console.log(AYUDA); return 0; }
    if (a === "--json") op.json = true;
    else if (a === "--expediente" || a === "--desde") {
      const v = argv[++i];
      if (!v || v.startsWith("--")) { console.error(`Falta el valor de ${a}. Usa --help.`); return 2; }
      op[a.slice(2)] = v;
    } else { console.error(`No entiendo «${a}». Usa --help.`); return 2; }
  }
  if (op.desde && !fechaValida(op.desde)) { console.error("--desde va como AAAA-MM-DD."); return 2; }
  const archivo = path.join(op.expediente, "paridad", "historial.csv");
  if (!fs.existsSync(archivo)) {
    const msg = `No encontré ${archivo}. Todavía no hay pantallas cerradas ni paridad medida.`;
    if (op.json) console.log(JSON.stringify({ ok: false, error: msg }));
    else console.error(msg);
    return 1;
  }
  const filas = leerCsv(fs.readFileSync(archivo, "utf8"));
  const avisoCab = filas.length && !CABECERA.every((h) => h in filas[0]) ? [`la cabecera no es ${CABECERA.join(",")}`] : [];
  const mapa = path.join(op.expediente, "mapa.md");
  const tipos = fs.existsSync(mapa) ? tiposDesdeMapa(fs.readFileSync(mapa, "utf8")) : {};
  const r = analizar(filas, { tipos, desde: op.desde });
  r.avisos.unshift(...avisoCab);
  if (op.json) console.log(JSON.stringify({ ok: true, archivo, ...r }, null, 2));
  else console.log(texto(r, archivo));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { console.error(`Error: ${e.message}`); process.exitCode = 2; }
}
