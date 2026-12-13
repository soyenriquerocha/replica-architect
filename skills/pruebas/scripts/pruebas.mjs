#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// pruebas.mjs — arma el plan de pruebas desde los recorridos de mapa.md y el catálogo de casos traviesos, valida y
// resume los fallos, y calcula qué parte de los recorridos vitales pasa su caso feliz. Solo archivos locales.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const CATALOGO = path.resolve(AQUI, "..", "assets", "casos.json");

const AYUDA = `pruebas.mjs — plan de pruebas, fallos y resumen

Uso:
  node pruebas.mjs plan       escribe o completa pruebas/plan.csv desde mapa.md (no toca filas con resultado)
  node pruebas.mjs fallos     valida pruebas/fallos.csv y resume por gravedad; sale 1 si hay un «bloquea» abierto
  node pruebas.mjs resumen    porcentaje de recorridos vitales con su caso feliz en «pasa»
  Opciones: --expediente <dir> (por defecto trabajo/expediente) · --sin-graves (fallos: «grave» abierto también
            sale 1) · --anotar (fallos: agrega el conteo a paridad/historial.csv) · --exige-todos (resumen: sale 1
            si no hay recorridos vitales o si alguno no tiene su caso feliz en «pasa») · --json · --help

Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

export const CABECERA_PLAN = "id,recorrido,tipo,caso,pasos,esperado,automatizada,resultado,fecha";
export const CABECERA_FALLOS = "id,gravedad,recorrido,caso,pasos,esperado,visto,estado,prueba,fecha";
export const CABECERA_HISTORIAL = "fecha,tipo,id,medida,valor,fuente";
// Tres gravedades: lo que no se puede entregar, lo que se arregla antes de enseñar y lo que puede esperar.
export const GRAVEDADES = ["bloquea", "grave", "molesta"];
export const ESTADOS_FALLO = ["abierto", "arreglado", "descartado", "por-confirmar"];
export const RESULTADOS = ["", "pasa", "falla", "por-confirmar", "no-aplica"];
export const NIVELES = ["vital", "esperada", "comoda", "detalle", "fuera"];
// Un recorrido sin «- Nivel:» se trata como «esperada»: recibe el caso feliz y los de siempre, ni más ni menos.
const NIVEL_POR_DEFECTO = "esperada";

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
const cabeceraCsv = (texto) => (filasCsv(texto)[0] ?? []).map(normalizarCabecera).join(",");
const celda = (v) => (/[",\r\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
export const aCsv = (cabecera, filas) => [cabecera, ...filas.map((f) => cabecera.split(",").map((k) => celda(f[k])).join(","))].join("\n") + "\n";

// ---------------------------------------------------------------------------------------------------------------
// Recorridos y plan
// ---------------------------------------------------------------------------------------------------------------
/** Lee cada «### R-nn nombre» con sus líneas «- Nivel:» y «- Etiquetas:». */
export function leerRecorridos(texto) {
  const recorridos = [];
  let actual = null;
  for (const linea of String(texto ?? "").split(/\r?\n/)) {
    const h = linea.match(/^###\s+(R-\d{2,})\b\s*(.*)$/);
    if (h) {
      actual = { id: h[1], nombre: h[2].trim(), nivel: null, etiquetas: [] };
      recorridos.push(actual);
      continue;
    }
    if (/^#{1,3}\s/.test(linea)) {
      actual = null;
      continue;
    }
    if (!actual) continue;
    const n = linea.match(/^\s*[-*]?\s*nivel:\s*([\wáéíóú-]+)/i);
    if (n) actual.nivel = n[1].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const e = linea.match(/^\s*[-*]?\s*etiquetas:\s*(.+)$/i);
    if (e) actual.etiquetas = e[1].split(/[,\s]+/).map((x) => x.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")).filter(Boolean);
  }
  return recorridos;
}

export const leerCatalogo = (ruta = CATALOGO) => JSON.parse(fs.readFileSync(ruta, "utf8"));
const aplica = (caso, etiquetas) => caso.aplica.includes("todos") || caso.aplica.some((a) => etiquetas.includes(a));

/** Casos de un recorrido según su nivel: el esfuerzo sigue a la prioridad. */
export function casosDe(recorrido, catalogo) {
  const nivel = recorrido.nivel ?? NIVEL_POR_DEFECTO;
  const feliz = {
    id: `${recorrido.id}.feliz`,
    recorrido: recorrido.id,
    tipo: "feliz",
    caso: `camino feliz: ${recorrido.nombre || recorrido.id}`,
    pasos: `recorre ${recorrido.id} de punta a punta como dice mapa.md`,
    esperado: "termina sin ayuda, sin errores en consola ni respuestas 500",
    automatizada: "si",
  };
  if (nivel === "fuera") return [];
  if (nivel === "comoda" || nivel === "detalle") return [feliz];
  const aplicables = catalogo.casos.filter((c) => aplica(c, recorrido.etiquetas));
  const traviesos = nivel === "vital" ? aplicables : aplicables.filter((c) => catalogo.siempre.includes(c.id));
  const negativos = nivel === "vital" ? (catalogo.negativos ?? []).filter((c) => aplica(c, recorrido.etiquetas)) : [];
  const fila = (c, tipo) => ({
    id: `${recorrido.id}.${c.id}`,
    recorrido: recorrido.id,
    tipo,
    caso: c.caso,
    pasos: c.pasos,
    esperado: c.esperado,
    automatizada: c.automatizable ? "si" : "no",
  });
  return [feliz, ...traviesos.map((c) => fila(c, "travieso")), ...negativos.map((c) => fila(c, "negativo"))];
}

/** Junta el plan nuevo con el que ya existe: las filas con resultado no se tocan; las extras se quedan al final. */
export function armarPlan(recorridos, catalogo, existente = []) {
  const previas = new Map(existente.map((f) => [f.id, f]));
  const nuevas = recorridos.flatMap((r) => casosDe(r, catalogo));
  const ids = new Set(nuevas.map((f) => f.id));
  const plan = nuevas.map((f) => {
    const previa = previas.get(f.id);
    return previa && previa.resultado ? previa : { ...f, resultado: "", fecha: "" };
  });
  for (const f of existente) if (!ids.has(f.id)) plan.push(f);
  return plan;
}

// ---------------------------------------------------------------------------------------------------------------
// Fallos y resumen
// ---------------------------------------------------------------------------------------------------------------
const esFecha = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function revisarFallos(texto, { sinGraves = false } = {}) {
  const errores = [];
  if (cabeceraCsv(texto) !== CABECERA_FALLOS) errores.push(`fallos.csv: la cabecera debe ser «${CABECERA_FALLOS}»`);
  const filas = leerCsv(texto);
  const ids = new Set();
  const abiertos = Object.fromEntries(GRAVEDADES.map((g) => [g, 0]));
  let porConfirmar = 0;
  filas.forEach((f, i) => {
    const donde = `fallos.csv fila ${i + 2} (${f.id || "sin id"})`;
    if (!/^X-\d{3}$/.test(f.id)) errores.push(`${donde}: id mal formado (X-001, X-002…)`);
    else if (ids.has(f.id)) errores.push(`${donde}: id repetido`);
    ids.add(f.id);
    if (!GRAVEDADES.includes(f.gravedad)) errores.push(`${donde}: gravedad «${f.gravedad}» no es una de: ${GRAVEDADES.join(", ")}`);
    if (!ESTADOS_FALLO.includes(f.estado)) errores.push(`${donde}: estado «${f.estado}» no es uno de: ${ESTADOS_FALLO.join(", ")}`);
    if (!f.pasos) errores.push(`${donde}: faltan los pasos para repetirlo`);
    if (f.estado === "arreglado" && !f.prueba) errores.push(`${donde}: «arreglado» necesita la prueba que lo demuestra`);
    if (f.fecha && !esFecha(f.fecha)) errores.push(`${donde}: fecha «${f.fecha}» no es AAAA-MM-DD`);
    if (f.estado === "abierto" && abiertos[f.gravedad] != null) abiertos[f.gravedad]++;
    if (f.estado === "por-confirmar") porConfirmar++;
  });
  const frenan = abiertos.bloquea > 0 || (sinGraves && abiertos.grave > 0);
  return { errores, abiertos, porConfirmar, total: filas.length, frenan };
}

export function resumir(recorridos, plan) {
  const vitales = recorridos.filter((r) => r.nivel === "vital");
  const pasan = vitales.filter((r) => plan.some((f) => f.id === `${r.id}.feliz` && f.resultado === "pasa"));
  const faltan = vitales.filter((r) => !pasan.includes(r)).map((r) => r.id);
  const porcentaje = vitales.length ? Math.round((pasan.length / vitales.length) * 100) : null;
  const conteo = Object.fromEntries(RESULTADOS.filter(Boolean).map((k) => [k, plan.filter((f) => f.resultado === k).length]));
  conteo["sin-resultado"] = plan.filter((f) => !f.resultado).length;
  return { vitales: vitales.length, pasan: pasan.length, porcentaje, faltan, conteo };
}

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function anotarHistorial(expediente, abiertos) {
  const hist = path.join(expediente, "paridad", "historial.csv");
  fs.mkdirSync(path.dirname(hist), { recursive: true });
  if (!fs.existsSync(hist)) fs.writeFileSync(hist, CABECERA_HISTORIAL + "\n");
  const previo = fs.readFileSync(hist, "utf8");
  const filas = GRAVEDADES.map((g) => [hoy(), "fallos", g, "abiertos", abiertos[g], "pruebas.mjs"].join(","));
  fs.appendFileSync(hist, (previo.endsWith("\n") ? "" : "\n") + filas.join("\n") + "\n");
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
const usoMal = (m) => Object.assign(new Error(m), { codigo: 2 });

export function leerArgs(argv) {
  const o = { orden: null, expediente: path.join("trabajo", "expediente"), sinGraves: false, anotar: false, exigeTodos: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--sin-graves") o.sinGraves = true;
    else if (a === "--anotar") o.anotar = true;
    else if (a === "--exige-todos") o.exigeTodos = true;
    else if (a === "--expediente") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw usoMal("--expediente necesita una carpeta");
      o.expediente = argv[++i];
    } else if (!a.startsWith("--") && !o.orden) o.orden = a;
    else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (!o.help && !["plan", "fallos", "resumen"].includes(o.orden)) throw usoMal("di qué hacer: «plan», «fallos» o «resumen»");
  return o;
}

const leer = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);
const imprimir = (o, datos, texto) => {
  if (o.json) process.stdout.write(JSON.stringify(datos, null, 2) + "\n");
  else console.log(texto);
};

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    const exp = path.resolve(o.expediente);
    if (!fs.existsSync(exp)) throw usoMal(`no existe la carpeta del expediente: ${o.expediente}`);
    const rutaPlan = path.join(exp, "pruebas", "plan.csv");
    if (o.orden === "plan" || o.orden === "resumen") {
      const mapa = leer(path.join(exp, "mapa.md"));
      if (mapa == null) {
        imprimir(o, { pasa: false, errores: ["falta mapa.md: corre primero la skill reconocer"] }, "ERROR  falta mapa.md: corre primero la skill reconocer");
        return 1;
      }
      const recorridos = leerRecorridos(mapa);
      const sinNivel = recorridos.filter((r) => !r.nivel).map((r) => r.id);
      const nivelRaro = recorridos.filter((r) => r.nivel && !NIVELES.includes(r.nivel)).map((r) => `${r.id} (${r.nivel})`);
      const textoPlan = leer(rutaPlan);
      const existente = textoPlan ? leerCsv(textoPlan) : [];
      if (o.orden === "resumen") {
        const r = resumir(recorridos, existente);
        // Con --exige-todos (la compuerta de producción) hace falta al menos un recorrido vital y todos en «pasa».
        const pasa = !o.exigeTodos || (r.vitales > 0 && r.pasan === r.vitales);
        const texto = `Recorridos vitales con su caso feliz en «pasa»: ${r.pasan} de ${r.vitales}${r.porcentaje == null ? "" : ` (${r.porcentaje} %)`}${r.faltan.length ? ` · faltan: ${r.faltan.join(", ")}` : ""}`;
        const extra = pasa ? "" : r.vitales ? "\nNo pasa: cada recorrido vital necesita su caso feliz corrido y en «pasa» en pruebas/plan.csv." : "\nNo pasa: mapa.md no marca ningún recorrido vital («- Nivel: vital»).";
        imprimir(o, { pasa, ...r }, texto + extra);
        return pasa ? 0 : 1;
      }
      if (!recorridos.length) {
        imprimir(o, { pasa: false, errores: ["mapa.md no tiene recorridos («### R-01 …»)"] }, "ERROR  mapa.md no tiene recorridos («### R-01 …»)");
        return 1;
      }
      if (nivelRaro.length) {
        imprimir(o, { pasa: false, errores: [`nivel desconocido en: ${nivelRaro.join(", ")}`] }, `ERROR  nivel desconocido en: ${nivelRaro.join(", ")}`);
        return 1;
      }
      const plan = armarPlan(recorridos, leerCatalogo(), existente);
      fs.mkdirSync(path.dirname(rutaPlan), { recursive: true });
      fs.writeFileSync(rutaPlan, aCsv(CABECERA_PLAN, plan));
      const avisos = sinNivel.length ? [`sin «- Nivel:» (los traté como «${NIVEL_POR_DEFECTO}»): ${sinNivel.join(", ")}`] : [];
      imprimir(o, { pasa: true, filas: plan.length, recorridos: recorridos.length, avisos, archivo: rutaPlan }, [`Escribí ${plan.length} casos para ${recorridos.length} recorridos en ${path.relative(process.cwd(), rutaPlan)}.`, ...avisos.map((a) => `AVISO  ${a}`)].join("\n"));
      return 0;
    }
    const textoFallos = leer(path.join(exp, "pruebas", "fallos.csv"));
    if (textoFallos == null) {
      imprimir(o, { pasa: true, total: 0, abiertos: {}, nota: "no hay fallos.csv todavía" }, "No hay pruebas/fallos.csv todavía: nada que revisar.");
      return 0;
    }
    const r = revisarFallos(textoFallos, { sinGraves: o.sinGraves });
    if (o.anotar && !r.errores.length) anotarHistorial(exp, r.abiertos);
    const pasa = !r.errores.length && !r.frenan;
    const lineas = [
      ...r.errores.map((e) => `ERROR  ${e}`),
      `Abiertos: bloquea ${r.abiertos.bloquea} · grave ${r.abiertos.grave} · molesta ${r.abiertos.molesta} · por confirmar ${r.porConfirmar} (de ${r.total})`,
      r.frenan ? (r.abiertos.bloquea ? "No se entrega: hay un «bloquea» abierto." : "No se entrega: hay un «grave» abierto (--sin-graves).") : pasa ? "Pasa." : "No pasa.",
    ];
    imprimir(o, { pasa, ...r }, lineas.join("\n"));
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`pruebas.mjs: ${e.message}`);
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
