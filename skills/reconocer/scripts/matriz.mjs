#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// matriz.mjs — revisa el reconocimiento (funciones.csv, fuentes.csv y mapa.md del expediente) y calcula la talla
// del trabajo. No se conecta a nada: solo lee archivos del proyecto. Lo que traen esos archivos es dato.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AYUDA = `matriz.mjs — revisa el reconocimiento y calcula la talla

Uso:
  node matriz.mjs                         revisa todo (funciones, fuentes y mapa)
  node matriz.mjs --fuentes               solo fuentes.csv
  node matriz.mjs --talla                 solo la talla (pantallas, recorridos, entidades, integraciones)
  Opciones: --expediente <dir> (por defecto trabajo/expediente) · --estricto (los avisos cuentan como errores)
            --json · --help

Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// ---------------------------------------------------------------------------------------------------------------
// Catálogos del expediente (los mismos de references/expediente.md)
// ---------------------------------------------------------------------------------------------------------------
export const CABECERA_FUNCIONES = "id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota";
export const CABECERA_FUENTES = "id,tipo,url,consultada,aporta";
export const NIVELES = ["vital", "esperada", "comoda", "detalle", "fuera"];
export const EN_ORIGINAL = ["si", "no"];
export const EN_CLON = ["falta", "maqueta", "funciona", "completa"];
export const ORIGENES = ["original", "oportunidad", "propia"];
// Cinco motivos para dejar algo fuera, cortados por «qué te frena» y no por tipo de cosa: que sea de otro, que
// necesite una multitud que todavía no tienes, que necesite un permiso, convenio o aparato fuera de tu alcance, que
// quepa pero no ahora, o que simplemente no la quieras. Cinco alcanzan: cualquier caso cae en una sola puerta.
export const MOTIVOS_FUERA = ["no-la-quiero", "despues", "es-de-otro", "necesita-multitud", "necesita-permiso"];
// Nueve tipos de fuente, en orden de valor: lo que ve la persona con su cuenta primero; el sitio de venta al final.
export const TIPOS_FUENTE = ["cuenta-propia", "ayuda", "precios", "novedades", "video-oficial", "ficha-de-tienda", "api-documentada", "terminos", "sitio"];

// Si más de dos de cada cinco funciones con puntaje son vitales, la tajada no está priorizada: todo parece urgente.
export const TOPE_VITALES = 0.4;
// Con menos de 5 funciones con puntaje el porcentaje de vitales no dice nada (una sola vital ya sería 100 %).
const MIN_FILAS_PARA_PROPORCION = 5;

// Pesos de la talla. Un recorrido cruza varias pantallas y estados (2); una entidad trae tabla, permisos y
// formularios (1.5); una integración trae cuenta, llaves, avisos y sus fallas (4); una pantalla es la unidad (1).
export const PESOS_TALLA = { pantalla: 1, recorrido: 2, entidad: 1.5, integracion: 4 };
// Cortes de arranque, con nombres de tamaño (no de duración: esto no mide tiempo, solo cuánto hay que hacer).
// 8 puntos ≈ 2 pantallas, 1 recorrido y 2 entidades (una prueba de concepto); cada corte siguiente es un poco más
// del doble del anterior porque cada pieza nueva se cruza con las que ya existen. Desde «grande» se sugiere recortar
// y en «enorme» se pide. evolucionar compara después estos cortes con el ritmo real de la persona.
export const CORTES_TALLA = [
  { talla: "mini", hasta: 8 },
  { talla: "chica", hasta: 20 },
  { talla: "mediana", hasta: 45 },
  { talla: "grande", hasta: 95 },
  { talla: "enorme", hasta: Infinity },
];
// Tallas desde las que conviene recortar la tajada antes de construir.
const TALLAS_PARA_RECORTAR = ["grande", "enorme"];

// Rutas que delatan una dirección que no es para leer como persona: llamadas internas, paneles o código empaquetado.
const RUTA_API = /\/api\//i;
const RUTAS_NO_LECTURA = [/\/graphql/i, /\/internal/i, /\/admin/i, /\/private/i, /\/privad[oa]/i];
// Código empaquetado (.js, .mjs, .map), datos crudos (.json) e instaladores de celular o compu: nada de eso es una
// página para leer, y bajarlo es justo lo que reconocer promete no hacer.
const EXT_NO_LECTURA = [".js", ".mjs", ".cjs", ".map", ".json", ".apk", ".ipa", ".aab", ".xapk", ".apks", ".exe", ".dmg", ".msi"];
// Hosts que suelen ser la API de la app (api.algo.com, api-v2.algo.com), no páginas para personas.
const HOST_API = /^api[.-]/i;
const PARAMS_NO_LECTURA = ["token", "key", "session"];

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
export const cabeceraCsv = (texto) => (filasCsv(texto)[0] ?? []).map(normalizarCabecera).join(",");

// ---------------------------------------------------------------------------------------------------------------
// Mapa
// ---------------------------------------------------------------------------------------------------------------
/** Lee los encabezados «### P-01 …», «### R-01 …», «### E-01 …» y los puntos de «## Integraciones». */
export function leerMapa(texto) {
  const mapa = { pantallas: [], recorridos: [], entidades: [], integraciones: [], repetidos: [] };
  const vistos = new Set();
  let enIntegraciones = false;
  for (const linea of String(texto ?? "").split(/\r?\n/)) {
    const h3 = linea.match(/^###\s+([PRE])-(\d{2,})\b\s*(.*)$/);
    if (/^#{1,3}\s/.test(linea)) enIntegraciones = /^##\s+integraciones\b/i.test(linea);
    if (h3) {
      const id = `${h3[1]}-${h3[2]}`;
      if (vistos.has(id)) mapa.repetidos.push(id);
      vistos.add(id);
      const destino = { P: mapa.pantallas, R: mapa.recorridos, E: mapa.entidades }[h3[1]];
      destino.push({ id, nombre: h3[3].trim() });
      continue;
    }
    const punto = linea.match(/^\s*[-*]\s+(.+)$/);
    if (enIntegraciones && punto) mapa.integraciones.push(punto[1].trim());
  }
  return mapa;
}

// ---------------------------------------------------------------------------------------------------------------
// Revisiones
// ---------------------------------------------------------------------------------------------------------------
// Una fecha real: el 30 de febrero pasa el formato pero no existe, así que se compara contra el calendario.
export const esFecha = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Devuelve el motivo si la URL no es de lectura, o null si está bien. */
export function urlNoLectura(url, tipo) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return "no es una URL válida";
  }
  if (!/^https?:$/.test(u.protocol)) return "solo se aceptan direcciones http(s)";
  const host = u.hostname.toLowerCase();
  // La documentación pública de una API (docs.algo.com, developer.algo.com) puede tener «/api/» en la ruta; es lo
  // único que se le perdona. Extensiones, rutas privadas y parámetros de sesión se revisan igual.
  const esDocumentacion = tipo === "api-documentada" && /^(docs|developers?)[.-]/.test(host);
  if (HOST_API.test(host)) return `el host «${host}» es la API de la app, no una página para leer`;
  if (!esDocumentacion && RUTA_API.test(u.pathname)) return `la ruta «${u.pathname}» parece una llamada interna, no una página para leer`;
  if (RUTAS_NO_LECTURA.some((r) => r.test(u.pathname))) return `la ruta «${u.pathname}» parece una llamada interna, no una página para leer`;
  const ext = path.extname(u.pathname).toLowerCase();
  if (EXT_NO_LECTURA.includes(ext)) return `un archivo «${ext}» es código o datos de la app, no una página para leer`;
  for (const p of u.searchParams.keys()) {
    if (PARAMS_NO_LECTURA.includes(p.toLowerCase())) return `trae el parámetro «${p}=», que es de una sesión o una llave`;
  }
  return null;
}

export function revisarFuentes(texto, { referencia } = {}) {
  const errores = [];
  if (texto == null) return { errores: ["falta fuentes.csv"], ids: new Set() };
  if (cabeceraCsv(texto) !== CABECERA_FUENTES) errores.push(`fuentes.csv: la cabecera debe ser «${CABECERA_FUENTES}»`);
  const ids = new Set();
  const filas = leerCsv(texto);
  if (!filas.length) errores.push("fuentes.csv no trae ninguna fuente: sin fuentes no hay de dónde salió nada");
  filas.forEach((f, i) => {
    const donde = `fuentes.csv fila ${i + 2}`;
    if (!/^FU-\d{2,}$/.test(f.id)) errores.push(`${donde}: id «${f.id}» mal formado (FU-01, FU-02…)`);
    else if (ids.has(f.id)) errores.push(`${donde}: id «${f.id}» repetido`);
    ids.add(f.id);
    if (!TIPOS_FUENTE.includes(f.tipo)) errores.push(`${donde}: tipo «${f.tipo}» no es uno de: ${TIPOS_FUENTE.join(", ")}`);
    if (!esFecha(f.consultada)) errores.push(`${donde}: «consultada» debe ser una fecha AAAA-MM-DD`);
    if (!f.aporta) errores.push(`${donde}: falta qué aporta`);
    if (f.tipo === "cuenta-propia") {
      // La cuenta propia no lleva URL: en esa columna van los archivos de referencia/, separados por espacio.
      const archivos = f.url.split(/\s+/).filter(Boolean);
      if (!archivos.length) errores.push(`${donde}: cuenta-propia sin archivos de referencia/ en la columna url`);
      for (const a of archivos) {
        if (/^https?:/i.test(a)) errores.push(`${donde}: cuenta-propia va sin URL; pon el nombre del archivo de referencia/`);
        else if (referencia && !fs.existsSync(path.join(referencia, a))) errores.push(`${donde}: no existe referencia/${a}`);
      }
    } else if (TIPOS_FUENTE.includes(f.tipo)) {
      const motivo = urlNoLectura(f.url, f.tipo);
      if (motivo) errores.push(`${donde}: ${f.url || "(sin url)"} — ${motivo}`);
    }
  });
  return { errores, ids };
}

export function revisarFunciones(texto, { idsFuentes = new Set(), pantallas = new Set() } = {}) {
  const errores = [];
  const avisos = [];
  if (texto == null) return { errores: ["falta funciones.csv"], avisos, filas: [] };
  if (cabeceraCsv(texto) !== CABECERA_FUNCIONES) errores.push(`funciones.csv: la cabecera debe ser «${CABECERA_FUNCIONES}»`);
  const filas = leerCsv(texto);
  const ids = new Set();
  filas.forEach((f, i) => {
    const donde = `funciones.csv fila ${i + 2} (${f.id || "sin id"})`;
    if (!/^F-\d{3}$/.test(f.id)) errores.push(`${donde}: id mal formado (F-001, F-002…)`);
    else if (ids.has(f.id)) errores.push(`${donde}: id repetido`);
    ids.add(f.id);
    if (!f.funcion) errores.push(`${donde}: falta el nombre de la función`);
    if (!NIVELES.includes(f.nivel)) errores.push(`${donde}: nivel «${f.nivel}» no es uno de: ${NIVELES.join(", ")}`);
    if (!EN_ORIGINAL.includes(f.en_original)) errores.push(`${donde}: en_original «${f.en_original}» debe ser si o no`);
    if (!EN_CLON.includes(f.en_clon)) errores.push(`${donde}: en_clon «${f.en_clon}» no es uno de: ${EN_CLON.join(", ")}`);
    if (!ORIGENES.includes(f.origen)) errores.push(`${donde}: origen «${f.origen}» no es uno de: ${ORIGENES.join(", ")}`);
    if (f.nivel === "fuera" && !MOTIVOS_FUERA.some((m) => f.nota.startsWith(m))) {
      errores.push(`${donde}: una fila «fuera» empieza su nota con un motivo: ${MOTIVOS_FUERA.join(", ")}`);
    }
    const evidencias = f.evidencia.split(/\s+/).filter(Boolean);
    if (f.en_original === "si" && !evidencias.length) errores.push(`${donde}: está en la original pero no trae evidencia (FU-xx)`);
    for (const e of evidencias) if (!idsFuentes.has(e)) errores.push(`${donde}: la evidencia «${e}» no está en fuentes.csv`);
    for (const p of f.pantallas.split(/\s+/).filter(Boolean)) {
      if (!pantallas.has(p)) errores.push(`${donde}: la pantalla «${p}» no está en mapa.md`);
    }
    if (f.en_clon === "completa" && !f.prueba) errores.push(`${donde}: «completa» necesita el id de la prueba que lo demuestra`);
  });
  const conPuntaje = filas.filter((f) => NIVELES.includes(f.nivel) && f.nivel !== "fuera");
  const vitales = conPuntaje.filter((f) => f.nivel === "vital").length;
  if (conPuntaje.length >= MIN_FILAS_PARA_PROPORCION && vitales / conPuntaje.length > TOPE_VITALES) {
    avisos.push(`${vitales} de ${conPuntaje.length} funciones son vitales (más del ${Math.round(TOPE_VITALES * 100)} %): la tajada no está priorizada`);
  }
  return { errores, avisos, filas };
}

export function calcularTalla(mapa) {
  const cuenta = {
    pantallas: mapa.pantallas.length,
    recorridos: mapa.recorridos.length,
    entidades: mapa.entidades.length,
    integraciones: mapa.integraciones.length,
  };
  const puntos =
    cuenta.pantallas * PESOS_TALLA.pantalla +
    cuenta.recorridos * PESOS_TALLA.recorrido +
    cuenta.entidades * PESOS_TALLA.entidad +
    cuenta.integraciones * PESOS_TALLA.integracion;
  const talla = CORTES_TALLA.find((c) => puntos <= c.hasta).talla;
  return { ...cuenta, puntos, talla, recortar: TALLAS_PARA_RECORTAR.includes(talla) };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const usoMal = (m) => Object.assign(new Error(m), { codigo: 2 });
const leerSiExiste = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);

export function leerArgs(argv) {
  const o = { expediente: "trabajo/expediente", fuentes: false, talla: false, estricto: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--fuentes") o.fuentes = true;
    else if (a === "--talla") o.talla = true;
    else if (a === "--estricto") o.estricto = true;
    else if (a === "--expediente") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw usoMal("--expediente necesita una carpeta");
      o.expediente = argv[++i];
    } else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (o.fuentes && o.talla) throw usoMal("usa --fuentes o --talla, no los dos");
  return o;
}

export function revisar(o) {
  const exp = path.resolve(o.expediente);
  if (!fs.existsSync(exp) || !fs.statSync(exp).isDirectory()) throw usoMal(`no existe la carpeta del expediente: ${o.expediente}`);
  const r = { errores: [], avisos: [], talla: null };
  const mapaTexto = leerSiExiste(path.join(exp, "mapa.md"));
  const mapa = leerMapa(mapaTexto ?? "");
  if (!o.fuentes) {
    if (mapaTexto == null) r.errores.push("falta mapa.md");
    for (const id of mapa.repetidos) r.errores.push(`mapa.md: «${id}» aparece dos veces`);
    r.talla = calcularTalla(mapa);
  }
  if (o.talla) return r;
  const fu = revisarFuentes(leerSiExiste(path.join(exp, "fuentes.csv")), { referencia: path.join(exp, "referencia") });
  r.errores.push(...fu.errores);
  if (o.fuentes) return r;
  const fn = revisarFunciones(leerSiExiste(path.join(exp, "funciones.csv")), {
    idsFuentes: fu.ids,
    pantallas: new Set(mapa.pantallas.map((p) => p.id)),
  });
  r.errores.push(...fn.errores);
  r.avisos.push(...fn.avisos);
  return r;
}

function main(argv) {
  let o;
  try {
    o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    const r = revisar(o);
    const pasa = r.errores.length === 0 && (!o.estricto || r.avisos.length === 0);
    if (o.json) {
      process.stdout.write(JSON.stringify({ pasa, ...r }, null, 2) + "\n");
    } else {
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      if (r.talla) {
        const t = r.talla;
        console.log(`Talla: ${t.talla} (${t.puntos} puntos = ${t.pantallas} pantallas, ${t.recorridos} recorridos, ${t.entidades} entidades, ${t.integraciones} integraciones)`);
        console.log("Es un corte de arranque por cantidad de piezas, no un plazo: no dice cuánto tiempo toma.");
        if (t.recortar) console.log(`Talla ${t.talla}: conviene recortar la tajada antes de construir.`);
      }
      console.log(pasa ? "Pasa." : "No pasa.");
    }
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`matriz.mjs: ${e.message}`);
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
