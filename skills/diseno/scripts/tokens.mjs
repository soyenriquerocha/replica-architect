#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// tokens.mjs — revisa los tokens de diseño de la réplica (roles de color, contraste, distancia de tono con la marca
// a evitar, escala de letra, espacios) y genera tokens.css. Solo lee y escribe archivos del proyecto.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AYUDA = `tokens.mjs — revisa los tokens de diseño y genera el CSS

Uso:
  node tokens.mjs revisar                       revisa trabajo/expediente/diseno/tokens.json
  node tokens.mjs revisar --arreglar            además propone el color más cercano que sí pasa
  node tokens.mjs revisar --arreglar --escribir   y lo guarda en tokens.json
  node tokens.mjs css                           escribe tokens.css junto a tokens.json
  Opciones: --archivo <tokens.json> · --config <marca.json> (por defecto trabajo/expediente/marca.json si existe)
            --lejos-de "#hex,#hex" (colores de los que el acento debe alejarse) · --nivel aa|aaa
            --salida <tokens.css> (solo css) · --json · --help

Revisa: los 12 roles de color · el contraste de cada par (WCAG 2.2, criterios 1.4.3 y 1.4.11) · que el acento
esté a 45° o más del color de la original · la escala de letra (base × razón) · campos de formulario de 16 px o
más · espacios múltiplos de 4.
Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// Doce roles: cubren fondo y dos alturas de superficie, borde, dos tonos de texto, el acento con su texto encima,
// tres estados (éxito, aviso, peligro) y el anillo de foco del teclado.
export const ROLES = ["fondo", "superficie", "superficie-alta", "borde", "texto", "texto-suave", "acento", "sobre-acento", "exito", "aviso", "peligro", "foco"];
// Pares que siempre se revisan aunque tokens.json no los liste: son los que aparecen en todas las pantallas.
export const PARES_OBLIGATORIOS = [
  { texto: "texto", fondo: "fondo", uso: "normal" },
  { texto: "texto", fondo: "superficie", uso: "normal" },
  { texto: "texto-suave", fondo: "fondo", uso: "normal" },
  { texto: "sobre-acento", fondo: "acento", uso: "normal" },
  { texto: "foco", fondo: "fondo", uso: "pieza" },
];
// Mínimos de contraste del estándar WCAG 2.2 (son hechos del estándar, no decisiones nuestras): texto normal y
// texto grande (1.4.3 en AA, 1.4.6 en AAA) y piezas de interfaz y foco (1.4.11, que solo tiene nivel AA).
export const MINIMOS = {
  aa: { normal: 4.5, grande: 3, pieza: 3 },
  aaa: { normal: 7, grande: 4.5, pieza: 3 },
};
// 45° en la rueda de color es una familia y media de las doce: el vecino de al lado no basta para dejar de parecerse.
export const DISTANCIA_TONO = 45;
// Por debajo de 0.12 de saturación un color se lee como gris; dos grises no «se parecen de marca» por el tono.
export const SATURACION_GRIS = 0.12;
// La escala va un paso abajo de la base (letra chica de apoyo) y cinco arriba (títulos): siete tamaños.
export const PASOS_ABAJO = 1;
export const PASOS_ARRIBA = 5;
// Menos de 12 px casi nadie lo lee en un celular.
export const LETRA_MINIMA = 12;
// Un campo de formulario con letra menor a 16 px hace que el celular acerque la pantalla solo al tocarlo.
export const LETRA_CAMPOS = 16;
// Ritmo de espacios en múltiplos de 4: cuadra con las pantallas de alta densidad y con casi cualquier biblioteca.
export const MULTIPLO_ESPACIO = 4;

// ---------------------------------------------------------------------------------------------------------------
// Color
// ---------------------------------------------------------------------------------------------------------------
/** Devuelve { r, g, b } o lanza un Error con un mensaje claro. */
export function leerColor(valor) {
  const v = String(valor ?? "").trim();
  if (/^rgba\(|^hsla\(/i.test(v) || /^#([0-9a-f]{4}|[0-9a-f]{8})$/i.test(v)) {
    throw new Error(`«${v}» trae transparencia: el contraste depende de lo que quede detrás. Usa un color sólido (#rgb o #rrggbb)`);
  }
  const m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) throw new Error(`«${v}» no es un color válido (#rgb o #rrggbb)`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
const aHex = ({ r, g, b }) => "#" + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("").toUpperCase();

/** Luminancia relativa según WCAG 2.2. */
export function luminancia(color) {
  const { r, g, b } = typeof color === "string" ? leerColor(color) : color;
  const canal = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}
export function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

export function aHsl(color) {
  const { r, g, b } = typeof color === "string" ? leerColor(color) : color;
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return { h: h * 60, s, l };
}
export function desdeHsl({ h, s, l }) {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const t = (x) => {
    let k = x;
    if (k < 0) k += 1;
    if (k > 1) k -= 1;
    if (k < 1 / 6) return p + (q - p) * 6 * k;
    if (k < 1 / 2) return q;
    if (k < 2 / 3) return p + (q - p) * (2 / 3 - k) * 6;
    return p;
  };
  const H = h / 360;
  return { r: t(H + 1 / 3) * 255, g: t(H) * 255, b: t(H - 1 / 3) * 255 };
}

/** Distancia de tono en grados (0 a 180) o null si los dos son casi grises. */
export function distanciaTono(a, b) {
  const x = aHsl(a);
  const y = aHsl(b);
  if (x.s < SATURACION_GRIS && y.s < SATURACION_GRIS) return null;
  const d = Math.abs(x.h - y.h) % 360;
  return d > 180 ? 360 - d : d;
}

/** Mueve solo la luminosidad del texto, de 1 % en 1 %, hasta pasar. Devuelve el hex más cercano o null. */
export function arreglarTexto(texto, fondo, minimo) {
  const base = aHsl(texto);
  for (let paso = 1; paso <= 100; paso++) {
    for (const signo of [-1, 1]) {
      const l = base.l + (signo * paso) / 100;
      if (l < 0 || l > 1) continue;
      const hex = aHex(desdeHsl({ ...base, l }));
      if (contraste(hex, fondo) >= minimo) return hex;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Revisión
// ---------------------------------------------------------------------------------------------------------------
export const escalaEsperada = (base, razon) => {
  const pasos = [];
  for (let i = -PASOS_ABAJO; i <= PASOS_ARRIBA; i++) pasos.push(Math.round(base * razon ** i));
  return pasos;
};
const sinFalta = (lista) => (Array.isArray(lista) ? lista : []).filter((x) => typeof x === "string" && !x.startsWith("[FALTA"));

export function revisarTokens(tokens, { nivel = "aa", lejosDe = [], arreglar = false } = {}) {
  const errores = [];
  const avisos = [];
  const arreglos = [];
  const minimos = MINIMOS[nivel];
  const temas = tokens?.colores && typeof tokens.colores === "object" ? Object.keys(tokens.colores) : [];
  if (!temas.length) errores.push("faltan «colores» (al menos el tema «claro»)");
  const pares = [...PARES_OBLIGATORIOS];
  for (const p of Array.isArray(tokens?.pares) ? tokens.pares : []) {
    if (!pares.some((q) => q.texto === p.texto && q.fondo === p.fondo)) pares.push(p);
  }
  for (const tema of temas) {
    const colores = tokens.colores[tema] ?? {};
    const validos = {};
    for (const rol of ROLES) {
      if (!(rol in colores)) {
        errores.push(`tema ${tema}: falta el rol «${rol}»`);
        continue;
      }
      try {
        leerColor(colores[rol]);
        validos[rol] = colores[rol];
      } catch (e) {
        errores.push(`tema ${tema}, ${rol}: ${e.message}`);
      }
    }
    for (const p of pares) {
      const minimo = minimos[p.uso];
      if (minimo == null) {
        errores.push(`par ${p.texto}/${p.fondo}: uso «${p.uso}» no es normal, grande ni pieza`);
        continue;
      }
      if (!validos[p.texto] || !validos[p.fondo]) continue;
      const c = contraste(validos[p.texto], validos[p.fondo]);
      if (c + 1e-9 < minimo) {
        const criterio = p.uso === "pieza" ? "1.4.11" : nivel === "aaa" ? "1.4.6" : "1.4.3";
        errores.push(`tema ${tema}: ${p.texto} sobre ${p.fondo} da ${c.toFixed(2)}:1 y el mínimo para «${p.uso}» es ${minimo}:1 (WCAG ${criterio})`);
        if (arreglar) {
          const nuevo = arreglarTexto(validos[p.texto], validos[p.fondo], minimo);
          if (nuevo) {
            arreglos.push({ tema, rol: p.texto, antes: validos[p.texto], despues: nuevo, contraste: Number(contraste(nuevo, validos[p.fondo]).toFixed(2)) });
            validos[p.texto] = nuevo;
          }
        }
      }
    }
    if (validos.acento) {
      for (const otro of lejosDe) {
        let d;
        try {
          d = distanciaTono(validos.acento, otro);
        } catch (e) {
          errores.push(`color a evitar: ${e.message}`);
          continue;
        }
        if (d != null && d < DISTANCIA_TONO) {
          errores.push(`tema ${tema}: el acento ${validos.acento} está a ${Math.round(d)}° de ${otro} (pide ${DISTANCIA_TONO}° o más): se parece al color de la original`);
        }
      }
    }
  }
  const tipo = tokens?.tipo;
  if (!tipo) errores.push("falta «tipo» (base, razon, pasos, campos)");
  else {
    const esperada = escalaEsperada(Number(tipo.base), Number(tipo.razon));
    const pasos = Array.isArray(tipo.pasos) ? tipo.pasos.map(Number) : [];
    if (pasos.join(",") !== esperada.join(",")) errores.push(`tipo.pasos debe ser ${esperada.join(", ")} (base ${tipo.base} × razón ${tipo.razon}); dice ${pasos.join(", ") || "nada"}`);
    for (const t of pasos) if (t < LETRA_MINIMA) errores.push(`tipo: ${t} px es menos de ${LETRA_MINIMA} px; casi nadie lo lee en el celular`);
    if (!(Number(tipo.campos) >= LETRA_CAMPOS)) errores.push(`tipo.campos debe ser ${LETRA_CAMPOS} px o más (con menos, el celular acerca la pantalla solo)`);
    if (!tipo.familia) avisos.push("tipo.familia está vacío: anota la letra y su licencia abierta");
  }
  const espacio = Array.isArray(tokens?.espacio) ? tokens.espacio : [];
  if (!espacio.length) errores.push("falta «espacio» (lista de espacios en px)");
  for (const e of espacio) if (Number(e) % MULTIPLO_ESPACIO !== 0) errores.push(`espacio ${e} no es múltiplo de ${MULTIPLO_ESPACIO}`);
  return { errores, avisos, arreglos };
}

// ---------------------------------------------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------------------------------------------
export function generarCss(tokens) {
  const lineas = ["/* tokens.css: lo genera tokens.mjs desde tokens.json. No lo edites a mano: cambia tokens.json y vuelve a generarlo. */", ":root {"];
  const claro = tokens.colores?.claro ?? tokens.colores?.[Object.keys(tokens.colores ?? {})[0]] ?? {};
  for (const rol of ROLES) if (claro[rol]) lineas.push(`  --color-${rol}: ${claro[rol]};`);
  const tipo = tokens.tipo ?? {};
  if (tipo.familia) lineas.push(`  --letra-familia: ${tipo.familia};`);
  (tipo.pasos ?? []).forEach((t, i) => lineas.push(`  --letra-${i + 1}: ${t}px;`));
  if (tipo.campos) lineas.push(`  --letra-campos: ${tipo.campos}px;`);
  (tokens.espacio ?? []).forEach((e, i) => lineas.push(`  --espacio-${i + 1}: ${e}px;`));
  for (const [k, v] of Object.entries(tokens.radio ?? {})) lineas.push(`  --radio-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(tokens.sombra ?? {})) lineas.push(`  --sombra-${k}: ${v};`);
  for (const [k, v] of Object.entries(tokens.movimiento ?? {})) lineas.push(`  --movimiento-${k}: ${v}ms;`);
  lineas.push("}");
  for (const tema of Object.keys(tokens.colores ?? {})) {
    if (tema === "claro") continue;
    lineas.push("", `[data-tema="${tema}"] {`);
    for (const rol of ROLES) if (tokens.colores[tema][rol]) lineas.push(`  --color-${rol}: ${tokens.colores[tema][rol]};`);
    lineas.push("}");
  }
  return lineas.join("\n") + "\n";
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
  const o = { orden: null, archivo: path.join("trabajo", "expediente", "diseno", "tokens.json"), config: null, lejosDe: [], nivel: "aa", salida: null, arreglar: false, escribir: false, json: false, help: false };
  const valor = (i, nombre) => {
    if (argv[i + 1] == null || argv[i + 1].startsWith("--")) throw usoMal(`${nombre} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--arreglar") o.arreglar = true;
    else if (a === "--escribir") o.escribir = true;
    else if (a === "--archivo") o.archivo = valor(i++, a);
    else if (a === "--config") o.config = valor(i++, a);
    else if (a === "--salida") o.salida = valor(i++, a);
    else if (a === "--lejos-de") o.lejosDe.push(...valor(i++, a).split(",").map((x) => x.trim()).filter(Boolean));
    else if (a === "--nivel") {
      o.nivel = valor(i++, a).toLowerCase();
      if (!MINIMOS[o.nivel]) throw usoMal("--nivel es aa o aaa");
    } else if (!a.startsWith("--") && !o.orden) o.orden = a;
    else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  if (!o.help && !["revisar", "css"].includes(o.orden)) throw usoMal("di qué hacer: «revisar» o «css»");
  if (o.escribir && !o.arreglar) throw usoMal("--escribir va con --arreglar");
  return o;
}

function leerJson(ruta, que) {
  try {
    return JSON.parse(fs.readFileSync(ruta, "utf8"));
  } catch (e) {
    throw usoMal(`no pude leer ${que} (${ruta}): ${e.message}`);
  }
}

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    if (!fs.existsSync(o.archivo)) throw usoMal(`no existe ${o.archivo}`);
    const tokens = leerJson(o.archivo, "tokens.json");
    if (o.orden === "css") {
      const salida = o.salida ?? path.join(path.dirname(o.archivo), "tokens.css");
      fs.writeFileSync(salida, generarCss(tokens));
      if (o.json) process.stdout.write(JSON.stringify({ pasa: true, salida }) + "\n");
      else console.log(`Escribí ${salida}`);
      return 0;
    }
    const config = o.config ?? (fs.existsSync(path.join("trabajo", "expediente", "marca.json")) ? path.join("trabajo", "expediente", "marca.json") : null);
    const marca = config ? leerJson(config, "marca.json") : null;
    const lejosDe = [...sinFalta(marca?.evitar?.colores), ...o.lejosDe];
    const r = revisarTokens(tokens, { nivel: o.nivel, lejosDe, arreglar: o.arreglar });
    if (o.escribir && r.arreglos.length) {
      for (const a of r.arreglos) tokens.colores[a.tema][a.rol] = a.despues;
      fs.writeFileSync(o.archivo, JSON.stringify(tokens, null, 2) + "\n");
    }
    const pasa = r.errores.length === 0;
    if (o.json) process.stdout.write(JSON.stringify({ pasa, ...r, escrito: Boolean(o.escribir && r.arreglos.length) }, null, 2) + "\n");
    else {
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      for (const a of r.arreglos) console.log(`ARREGLO  tema ${a.tema}, ${a.rol}: ${a.antes} → ${a.despues} (${a.contraste}:1)`);
      if (o.escribir && r.arreglos.length) console.log(`Guardé los arreglos en ${o.archivo}. Corre «revisar» otra vez.`);
      console.log(pasa ? "Pasa." : "No pasa.");
    }
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`tokens.mjs: ${e.message}`);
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
