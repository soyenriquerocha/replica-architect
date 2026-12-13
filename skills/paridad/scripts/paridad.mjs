#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// paridad.mjs: mide qué tanto de la tajada ya hace tu réplica, con la matriz funciones.csv del expediente.
// Da tres números por separado (funciones, estructura si se midió, mejoras propias) y un veredicto.
// Node >= 20, solo librería estándar, sin red.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AYUDA = `paridad.mjs: cuánto de la tajada ya hace tu réplica, con número y veredicto.

Uso:
  node paridad.mjs [--expediente trabajo/expediente] [--fallos <csv>] [--estructura <carpeta>]
                   [--minimo <n>] [--exige <veredicto>] [--md <archivo>] [--anotar] [--json]

Lee <expediente>/funciones.csv (con pruebas/plan.csv y pruebas/fallos.csv si existen) y calcula:
  · paridad de funciones = suma(peso × avance) / suma(peso), global y por zona (de la más floja a la más fuerte)
  · mediana de estructura (si das --estructura con los .json que guarda estructura.mjs)
  · mejoras propias (filas con en_original=no): hechas / total, aparte
  · veredicto: en-obra · para-probar-con-gente · para-lanzar (más la etiqueta con-ventaja)

Opciones:
  --expediente <dir>    carpeta del expediente (por defecto trabajo/expediente)
  --fallos <csv>        fallos.csv (por defecto <expediente>/pruebas/fallos.csv si existe)
  --plan <csv>          plan.csv (por defecto <expediente>/pruebas/plan.csv). Una «completa» solo cuenta si cada
                        id de su columna prueba está ahí con resultado «pasa»; si no, cuenta como «funciona»
  --estructura <dir>    carpeta con los resultados de estructura.mjs (*.json)
  --minimo <n>          sale con 1 si la paridad de funciones queda por debajo de n
  --exige <veredicto>   sale con 1 si el veredicto queda por debajo (para-probar-con-gente o para-lanzar)
  --md <archivo>        escribe el informe en Markdown
  --anotar              agrega una fila a <expediente>/paridad/historial.csv
  --json                salida en JSON
  --help                esta ayuda

Salida: 0 bien · 1 no pasa (--minimo o --exige) · 2 error de uso o matriz vacía.`;

// Peso por nivel. Una vital (5) pesa lo mismo que una esperada (3) más una cómoda (2): si falta una vital, no la
// compensa una sola cosa menor. El detalle (1) cuenta, pero casi no mueve el número.
export const PESOS = { vital: 5, esperada: 3, comoda: 2, detalle: 1 };
// Avance por estado del clon. Una maqueta se ve pero no hace nada: vale menos de la mitad (0.3). «Funciona» es el
// camino feliz sin los estados raros (vacío, error, sin permiso): le falta casi un tercio (0.7).
export const AVANCE = { falta: 0, maqueta: 0.3, funciona: 0.7, completa: 1 };
// Cortes del veredicto (de arranque; evolucionar puede proponer moverlos con datos del proyecto).
// 70: una tajada con las vitales funcionando y lo esperado a medias; con menos, quien la prueba topa huecos.
export const CORTE_PROBAR = 70;
// 85: deja fuera solo detalles y alguna cómoda; pedir 100 retrasa el lanzamiento por cosas que nadie nota.
export const CORTE_LANZAR = 85;
// 55: es donde estructura.mjs deja de decir «estructura distinta»; abajo, la gente no encuentra las cosas donde
// las espera.
export const CORTE_ESTRUCTURA = 55;
// Mejoras propias completas (origen=oportunidad) que hacen falta para la etiqueta con-ventaja: con una sola es una
// ocurrencia; con dos ya hay una razón para cambiarse.
export const MEJORAS_PARA_VENTAJA = 2;
export const ORDEN_VEREDICTO = ["en-obra", "para-probar-con-gente", "para-lanzar"];
const CABECERA = "id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota";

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

const limpio = (v) => String(v ?? "").trim().toLowerCase();
const redondear = (x) => Math.round(x * 100) / 100;

export function mediana(numeros) {
  const v = numeros.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Cuenta fallos abiertos por gravedad (bloquea, grave, molesta).
export function contarFallos(filas) {
  const abiertos = { bloquea: 0, grave: 0, molesta: 0 };
  for (const f of filas) {
    if (limpio(f.estado) !== "abierto") continue;
    const g = limpio(f.gravedad);
    if (g in abiertos) abiertos[g]++;
  }
  return abiertos;
}

export function decidirVeredicto({ paridad, vitales, fallos, estructura, mejorasVentaja }) {
  const { bloquea = 0, grave = 0 } = fallos ?? {};
  const vitalFloja = vitales.some((e) => e === "falta" || e === "maqueta");
  if (vitalFloja || bloquea > 0 || paridad < CORTE_PROBAR) return { veredicto: "en-obra", conVentaja: false };
  const todasCompletas = vitales.every((e) => e === "completa");
  const estructuraOk = estructura == null || estructura >= CORTE_ESTRUCTURA;
  if (todasCompletas && paridad >= CORTE_LANZAR && grave === 0 && estructuraOk) {
    return { veredicto: "para-lanzar", conVentaja: mejorasVentaja >= MEJORAS_PARA_VENTAJA };
  }
  return { veredicto: "para-probar-con-gente", conVentaja: false };
}

/** Ids de prueba con resultado «pasa» en plan.csv. null = no hay plan (nada demostrado). */
export function pruebasQuePasan(plan) {
  if (plan == null) return null;
  return new Set(plan.filter((f) => limpio(f.resultado) === "pasa").map((f) => String(f.id ?? "").trim()).filter(Boolean));
}

// `plan`: filas de pruebas/plan.csv. Si se pasa (también null = no existe), una «completa» solo cuenta si cada id de
// su columna prueba está en el plan con resultado «pasa». Sin `plan` (uso como librería) no se cruza.
export function calcular(filas, { fallos = [], estructura = [], plan } = {}) {
  const cruzar = plan !== undefined;
  const pasan = cruzar ? pruebasQuePasan(plan) : null;
  const avisos = [];
  const errores = [];
  const cuentan = [];
  const mejoras = { total: 0, hechas: 0, oportunidadCompletas: 0 };
  filas.forEach((f, i) => {
    const id = String(f.id ?? "").trim() || `fila ${i + 2}`;
    const nivel = limpio(f.nivel);
    if (nivel === "fuera") return;
    if (!(nivel in PESOS)) { errores.push(`${id}: nivel «${f.nivel}» no es vital, esperada, comoda, detalle ni fuera`); return; }
    let estado = limpio(f.en_clon);
    if (!(estado in AVANCE)) { errores.push(`${id}: en_clon «${f.en_clon}» no es falta, maqueta, funciona ni completa`); return; }
    if (estado === "completa" && !String(f.prueba ?? "").trim()) {
      avisos.push(`${id}: «completa» sin prueba que la demuestre; cuenta como «funciona»`);
      estado = "funciona";
    } else if (estado === "completa" && cruzar) {
      const ids = String(f.prueba).trim().split(/\s+/);
      const sinPasar = pasan == null ? ids : ids.filter((x) => !pasan.has(x));
      if (sinPasar.length) {
        avisos.push(`${id}: «completa» pero ${pasan == null ? "no hay pruebas/plan.csv" : `${sinPasar.join(", ")} no está en plan.csv con resultado «pasa»`}; cuenta como «funciona»`);
        estado = "funciona";
      }
    }
    if (limpio(f.en_original) === "no") {
      mejoras.total++;
      if (estado === "completa") {
        mejoras.hechas++;
        if (limpio(f.origen) === "oportunidad") mejoras.oportunidadCompletas++;
      }
      return;
    }
    cuentan.push({ id, funcion: String(f.funcion ?? "").trim(), zona: String(f.zona ?? "").trim() || "sin-zona", nivel, estado, peso: PESOS[nivel], avance: AVANCE[estado] });
  });
  if (!cuentan.length && !errores.length) errores.push("la matriz no tiene ninguna función que cuente (todas fuera o propias)");
  const suma = (lista) => lista.reduce((a, r) => a + r.peso, 0);
  const logrado = (lista) => lista.reduce((a, r) => a + r.peso * r.avance, 0);
  const pct = (lista) => (suma(lista) ? redondear((logrado(lista) / suma(lista)) * 100) : 0);
  const paridad = pct(cuentan);
  const porZona = {};
  for (const r of cuentan) (porZona[r.zona] ??= []).push(r);
  const zonas = Object.entries(porZona)
    .map(([zona, lista]) => ({ zona, paridad: pct(lista), funciones: lista.length }))
    .sort((a, b) => a.paridad - b.paridad || a.zona.localeCompare(b.zona));
  const faltantes = cuentan
    .filter((r) => r.avance < 1)
    .sort((a, b) => b.peso - a.peso || a.avance - b.avance || a.zona.localeCompare(b.zona) || a.id.localeCompare(b.id))
    .map(({ id, funcion, zona, nivel, estado }) => ({ id, funcion, zona, nivel, estado }));
  const abiertos = contarFallos(fallos);
  const estructuraMediana = estructura.length ? redondear(mediana(estructura)) : null;
  const { veredicto, conVentaja } = decidirVeredicto({
    paridad,
    vitales: cuentan.filter((r) => r.nivel === "vital").map((r) => r.estado),
    fallos: abiertos,
    estructura: estructuraMediana,
    mejorasVentaja: mejoras.oportunidadCompletas,
  });
  return { paridad, zonas, faltantes, mejoras: { hechas: mejoras.hechas, total: mejoras.total }, fallosAbiertos: abiertos, estructura: estructuraMediana, pantallasEstructura: estructura.length, veredicto, conVentaja, avisos, errores };
}

function leerEstructura(dir) {
  const valores = [];
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    try {
      const v = JSON.parse(fs.readFileSync(path.join(dir, n), "utf8")).parecido;
      if (Number.isFinite(v)) valores.push(v);
    } catch { /* un archivo roto no tumba la medición: se ignora */ }
  }
  return valores;
}

function aMarkdown(r) {
  const l = [`# Paridad`, "", `- Funciones: **${r.paridad} %**`, `- Estructura (mediana): ${r.estructura == null ? "no se midió" : `**${r.estructura}** de 100 (${r.pantallasEstructura} pantallas)`}`, `- Mejoras propias: ${r.mejoras.hechas} de ${r.mejoras.total} hechas`, `- Fallos abiertos: bloquea ${r.fallosAbiertos.bloquea} · grave ${r.fallosAbiertos.grave} · molesta ${r.fallosAbiertos.molesta}`, `- Veredicto: **${r.veredicto}**${r.conVentaja ? " · con-ventaja" : ""}`, "", "## Por zona", "", "| Zona | Paridad | Funciones |", "|---|---|---|"];
  for (const z of r.zonas) l.push(`| ${z.zona} | ${z.paridad} % | ${z.funciones} |`);
  l.push("", "## Lo que más pesa y falta", "", "| Id | Función | Zona | Nivel | Estado |", "|---|---|---|---|---|");
  for (const f of r.faltantes) l.push(`| ${f.id} | ${f.funcion} | ${f.zona} | ${f.nivel} | ${f.estado} |`);
  if (r.avisos.length) l.push("", "## Avisos", "", ...r.avisos.map((a) => `- ${a}`));
  return l.join("\n") + "\n";
}

// Fecha y hora LOCALES de la compu, no UTC: con toISOString(), en México después de las 18:00 (21:00 en Argentina)
// ya sale la fecha de mañana. Mismo par de funciones en cada script que fecha algo, para que cada skill viaje sola.
const dosCifras = (n) => String(n).padStart(2, "0");
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
export const horaLocal = (d = new Date()) => `${dosCifras(d.getHours())}:${dosCifras(d.getMinutes())}`;

function anotar(expediente, valor) {
  const archivo = path.join(expediente, "paridad", "historial.csv");
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, "fecha,tipo,id,medida,valor,fuente\n");
  const hoy = hoyLocal();
  fs.appendFileSync(archivo, `${hoy},paridad,global,porcentaje,${valor},paridad.mjs\n`);
}

function parsearArgs(argv) {
  const conValor = new Set(["--expediente", "--fallos", "--plan", "--estructura", "--minimo", "--exige", "--md"]);
  const banderas = new Set(["--anotar", "--json", "--help"]);
  const o = { expediente: "trabajo/expediente" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (banderas.has(a)) o[a.slice(2)] = true;
    else if (conValor.has(a)) {
      if (argv[i + 1] === undefined) throw new Error(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else throw new Error(`no conozco «${a}» (mira --help)`);
  }
  return o;
}

function principal(argv) {
  let o;
  try { o = parsearArgs(argv); } catch (e) { console.error(`Error: ${e.message}`); return 2; }
  if (o.help) { console.log(AYUDA); return 0; }
  if (o.exige && !ORDEN_VEREDICTO.includes(o.exige)) { console.error(`Error: --exige va con ${ORDEN_VEREDICTO.join(", ")}`); return 2; }
  if (o.minimo !== undefined && !Number.isFinite(Number(o.minimo))) { console.error("Error: --minimo necesita un número"); return 2; }
  const archivo = path.join(o.expediente, "funciones.csv");
  if (!fs.existsSync(archivo)) { console.error(`Error: no encuentro ${archivo}. Corre primero la skill reconocer.`); return 2; }
  const texto = fs.readFileSync(archivo, "utf8");
  const primera = texto.replace(/^﻿/, "").split(/\r?\n/)[0].trim().toLowerCase();
  if (primera !== CABECERA) console.error(`Aviso: la cabecera de funciones.csv no es la del expediente (${CABECERA}).`);
  const filas = leerCsv(texto);
  if (!filas.length) { console.error("Error: la matriz funciones.csv está vacía: no hay nada que medir. Corre la skill reconocer."); return 2; }
  const rutaFallos = o.fallos ?? path.join(o.expediente, "pruebas", "fallos.csv");
  if (o.fallos && !fs.existsSync(rutaFallos)) { console.error(`Error: no encuentro ${rutaFallos}`); return 2; }
  const fallos = fs.existsSync(rutaFallos) ? leerCsv(fs.readFileSync(rutaFallos, "utf8")) : [];
  if (o.estructura && !fs.existsSync(o.estructura)) { console.error(`Error: no encuentro la carpeta ${o.estructura}`); return 2; }
  const estructura = o.estructura ? leerEstructura(o.estructura) : [];
  const rutaPlan = o.plan ?? path.join(o.expediente, "pruebas", "plan.csv");
  if (o.plan && !fs.existsSync(rutaPlan)) { console.error(`Error: no encuentro ${rutaPlan}`); return 2; }
  const plan = fs.existsSync(rutaPlan) ? leerCsv(fs.readFileSync(rutaPlan, "utf8")) : null;
  const r = calcular(filas, { fallos, estructura, plan });
  if (r.errores.length) {
    if (o.json) console.log(JSON.stringify(r, null, 2));
    else for (const e of r.errores) console.error(`Error: ${e}`);
    return 2;
  }
  let codigo = 0;
  const motivos = [];
  if (o.minimo !== undefined && r.paridad < Number(o.minimo)) { codigo = 1; motivos.push(`la paridad ${r.paridad} % está debajo del mínimo ${o.minimo}`); }
  if (o.exige && ORDEN_VEREDICTO.indexOf(r.veredicto) < ORDEN_VEREDICTO.indexOf(o.exige)) { codigo = 1; motivos.push(`el veredicto es ${r.veredicto} y se pedía ${o.exige}`); }
  if (o.md) { fs.mkdirSync(path.dirname(path.resolve(o.md)), { recursive: true }); fs.writeFileSync(o.md, aMarkdown(r)); }
  if (o.anotar) anotar(o.expediente, r.paridad);
  if (o.json) console.log(JSON.stringify({ ...r, pasa: codigo === 0, motivos }, null, 2));
  else {
    console.log(`Funciones: ${r.paridad} %`);
    console.log(`Estructura: ${r.estructura == null ? "no se midió" : `${r.estructura} de 100 (mediana de ${r.pantallasEstructura})`}`);
    console.log(`Mejoras propias: ${r.mejoras.hechas} de ${r.mejoras.total}`);
    console.log(`Veredicto: ${r.veredicto}${r.conVentaja ? " (con-ventaja)" : ""}`);
    console.log("Por zona (de la más floja): " + r.zonas.map((z) => `${z.zona} ${z.paridad} %`).join(" · "));
    if (r.faltantes.length) console.log("Faltan primero: " + r.faltantes.slice(0, 5).map((f) => `${f.id} ${f.funcion} (${f.nivel}, ${f.estado})`).join(" · "));
    for (const a of r.avisos) console.log(`Aviso: ${a}`);
    for (const m of motivos) console.log(`No pasa: ${m}`);
  }
  return codigo;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
