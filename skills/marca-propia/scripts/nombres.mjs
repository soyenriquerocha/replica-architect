#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// nombres.mjs: filtra candidatos de nombre contra el de la app original, por letras y por sonido (en español).
// «despejado» solo quiere decir «no se parece a la original»; NO quiere decir que el nombre esté libre ni registrable.
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const AYUDA = `nombres.mjs: qué candidatos de nombre se parecen demasiado al de la original.

Uso:
  node nombres.mjs --original "Habitrek" --candidatos "Tilde,Rachita,Hábito"
  node nombres.mjs --original "Habitrek" --archivo candidatos.txt     (uno por renglón)

Por cada candidato mide el parecido de letras (distancia de edición) y el de sonido (clave fonética del español:
h muda, b/v, s/z/c, k/qu/c, y/ll, j/g, ks/x, ny/ñ, letras dobles), y si comparte las 4 primeras o las 4 últimas
letras. Veredicto: descartado · dudoso · despejado. También compara los candidatos entre sí.

«despejado» NO es «disponible»: el registro de marca lo buscas tú en la oficina de tu país.

Opciones: --original <nombre> · --candidatos a,b,c · --archivo <txt> · --json · --help
Salida: 0 hay al menos un despejado · 1 ninguno quedó despejado · 2 error de uso.`;

// 0.6 o más: más de la mitad de las letras o los sonidos en el mismo lugar; la gente los confunde.
export const CORTE_DESCARTADO = 0.6;
// Entre 0.4 y 0.6: se parecen lo bastante para que alguien pregunte «¿es la misma?».
export const CORTE_DUDOSO = 0.4;
// 4 letras: el trozo de arranque o de remate que la gente recuerda de un nombre.
export const TROZO = 4;
// Largo cómodo: con menos de 4 letras casi todo está tomado; con más de 12 nadie lo escribe bien a la primera.
export const LARGO_MIN = 4;
export const LARGO_MAX = 12;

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

// Solo letras, minúsculas, sin acentos (la ñ se queda: suena distinto).
export function normalizar(s) {
  return String(s).toLowerCase().replace(/ñ/g, "\u0001").normalize("NFD").replace(/\p{M}/gu, "").replace(/\u0001/g, "ñ").replace(/[^a-zñ]/g, "");
}

// Clave fonética del español (nuestra). El orden importa: primero los grupos de dos letras.
export function claveSonido(s) {
  let t = normalizar(s);
  t = t.replace(/ñ/g, "ny");
  t = t.replace(/ch/g, "\u0002"); // la «ch» suena; se protege antes de quitar la h muda
  t = t.replace(/qu/g, "k");
  t = t.replace(/ll/g, "y");
  t = t.replace(/h/g, "");
  t = t.replace(/c(?=[ei])/g, "s");
  t = t.replace(/c/g, "k");
  t = t.replace(/z/g, "s");
  t = t.replace(/v/g, "b");
  t = t.replace(/g(?=[ei])/g, "j");
  t = t.replace(/x/g, "ks");
  t = t.replace(/\u0002/g, "ch");
  return t.replace(/(.)\1+/g, "$1");
}

export function distancia(a, b) {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const act = [i];
    for (let j = 1; j <= n; j++) act[j] = Math.min(prev[j] + 1, act[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = act;
  }
  return prev[n];
}
export function parecido(a, b) {
  const mayor = Math.max(a.length, b.length);
  return mayor ? Math.round((1 - distancia(a, b) / mayor) * 1000) / 1000 : 1;
}

export function veredictoPor({ maximo, contiene, comparte }) {
  if (contiene || maximo >= CORTE_DESCARTADO) return "descartado";
  if (maximo >= CORTE_DUDOSO || comparte) return "dudoso";
  return "despejado";
}

export function evaluar(original, candidato) {
  const o = normalizar(original), c = normalizar(candidato);
  const letras = parecido(o, c);
  const sonido = parecido(claveSonido(original), claveSonido(candidato));
  const contiene = o.length > 0 && (c.includes(o) || (c.length >= TROZO && o.includes(c)));
  const comparte = o.length >= TROZO && c.length >= TROZO && (o.slice(0, TROZO) === c.slice(0, TROZO) || o.slice(-TROZO) === c.slice(-TROZO));
  const maximo = Math.max(letras, sonido);
  const avisos = [];
  if (c.length < LARGO_MIN || c.length > LARGO_MAX) avisos.push(`tiene ${c.length} letras (lo cómodo es de ${LARGO_MIN} a ${LARGO_MAX})`);
  // Tres consonantes seguidas cuesta decirlas, salvo que las dos últimas sean un grupo que el español sí junta.
  const grupos = /^(?:[bcfgkp][lr]|[dt]r|ch|ll|rr)$/;
  const tramo = [...c.matchAll(/(?=([b-df-hj-np-tv-zñ]{3}))/g)].map((m) => m[1]).find((t) => !grupos.test(t.slice(1)));
  if (tramo) avisos.push(`«${tramo}»: tres consonantes seguidas, difícil de decir`);
  const dominio = c.replace(/ñ/g, "n");
  return { candidato, letras, sonido, contiene, comparte, veredicto: veredictoPor({ maximo, contiene, comparte }), dominio, avisos };
}

export function evaluarTodos(original, candidatos) {
  const resultados = candidatos.map((c) => evaluar(original, c));
  const entreSi = [];
  for (let i = 0; i < candidatos.length; i++) {
    for (let j = i + 1; j < candidatos.length; j++) {
      const m = Math.max(parecido(normalizar(candidatos[i]), normalizar(candidatos[j])), parecido(claveSonido(candidatos[i]), claveSonido(candidatos[j])));
      if (m >= CORTE_DESCARTADO) entreSi.push({ a: candidatos[i], b: candidatos[j], parecido: m });
    }
  }
  return { original, resultados, entreSi, despejados: resultados.filter((r) => r.veredicto === "despejado").length };
}

function parsearArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json" || a === "--help") o[a.slice(2)] = true;
    else if (["--original", "--candidatos", "--archivo"].includes(a)) {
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
  if (!o.original || !normalizar(o.original)) { console.error("Error: falta --original"); return 2; }
  let candidatos = [];
  if (o.candidatos) candidatos = o.candidatos.split(",");
  else if (o.archivo) {
    if (!fs.existsSync(o.archivo)) { console.error(`Error: no encuentro ${o.archivo}`); return 2; }
    candidatos = fs.readFileSync(o.archivo, "utf8").split(/\r?\n/);
  }
  candidatos = candidatos.map((c) => c.trim()).filter((c) => c && normalizar(c));
  if (!candidatos.length) { console.error("Error: faltan candidatos (--candidatos o --archivo)"); return 2; }
  const r = evaluarTodos(o.original, candidatos);
  if (o.json) console.log(JSON.stringify(r, null, 2));
  else {
    for (const x of r.resultados) console.log(`${x.veredicto.padEnd(10)} ${x.candidato} (letras ${x.letras}, sonido ${x.sonido}${x.comparte ? ", comparte arranque o remate" : ""}${x.contiene ? ", contiene a la original" : ""})${x.avisos.length ? ` · ${x.avisos.join(" · ")}` : ""}`);
    for (const p of r.entreSi) console.log(`Aviso: «${p.a}» y «${p.b}» se parecen entre sí (${p.parecido})`);
    console.log("Recuerda: despejado no es disponible. Busca cada finalista en la oficina de marcas de tu país.");
  }
  return r.despejados ? 0 : 1;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
