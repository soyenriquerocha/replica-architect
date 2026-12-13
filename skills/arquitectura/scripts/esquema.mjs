#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// esquema.mjs — revisa esquema.sql sin conectarse a ninguna base de datos. Lee el archivo, quita comentarios y
// cuerpos de funciones, y aplica once revisiones (cuatro de error, siete de aviso). No ejecuta nada del SQL.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AYUDA = `esquema.mjs — revisa esquema.sql sin conectarse a nada

Uso:
  node esquema.mjs                         revisa trabajo/expediente/esquema.sql
  node esquema.mjs --archivo <ruta>        revisa otro archivo
  Opciones: --rls (exige seguridad por fila y una política en cada tabla; úsala con Supabase)
            --estricto (los avisos cuentan como errores) · --json · --help

Errores: tabla sin llave primaria · dinero que no es entero o sin columna de moneda · llave foránea sin «on delete»
         · con --rls, tabla sin seguridad por fila o sin política.
Avisos:  política «using (true)» · nombre que quizá es dinero («total», «saldo») · timestamp sin zona · columna foránea sin índice · tabla sin fecha de creación · columna de estado sin check
         ni tipo enumerado · nombres fuera de minúsculas_con_guion_bajo o palabras reservadas.
Salida: 0 bien · 1 no pasa · 2 error de uso.
`;

// Pedazos de nombre que delatan dinero, en español y en inglés (los dos idiomas aparecen en proyectos LATAM).
// El dinero se guarda en la unidad mínima (centavos) como entero: así sumar nunca pierde un centavo.
export const PALABRAS_DINERO = ["precio", "monto", "importe", "costo", "price", "amount", "cost", "fee"];
// Pedazos que a veces son dinero y a veces no («racha_total», «total_marcas», «saldo_de_vidas»). Solos no bastan
// para exigir nada: dan un aviso («si es dinero, entero y con moneda»). Junto a una palabra de arriba, ya es dinero.
export const PALABRAS_DINERO_AMBIGUAS = ["total", "saldo", "balance"];
// La columna que acompaña al dinero para saber en qué moneda está.
export const COLUMNAS_MONEDA = ["moneda", "currency"];
const TIPOS_ENTEROS = ["smallint", "integer", "int", "int2", "int4", "int8", "bigint", "serial", "bigserial"];
// Nombres que suelen usarse para el estado de una fila; sin check ni enum aceptan cualquier palabra mal escrita.
export const COLUMNAS_ESTADO = ["estado", "status", "etapa", "fase"];
// Tres reservadas que más se cuelan como nombres de tabla o columna y obligan a citarlas con comillas siempre.
export const RESERVADAS = ["user", "order", "group"];
const CREACION = ["creado_en", "created_at"];

// ---------------------------------------------------------------------------------------------------------------
// Lectura del SQL
// ---------------------------------------------------------------------------------------------------------------
/** Quita comentarios (-- y bloque), cuerpos $$…$$ y el contenido de los textos entre comillas simples. */
export function limpiarSql(sql) {
  let s = String(sql ?? "");
  s = s.replace(/\$([A-Za-z_]*)\$[\s\S]*?\$\1\$/g, "''");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "-" && s[i + 1] === "-") {
      while (i < s.length && s[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && s[i + 1] === "*") {
      const fin = s.indexOf("*/", i + 2);
      i = fin === -1 ? s.length : fin + 1;
      out += " ";
    } else if (c === "'") {
      let j = i + 1;
      while (j < s.length && !(s[j] === "'" && s[j + 1] !== "'")) j += s[j] === "'" ? 2 : 1;
      out += "''";
      i = j;
    } else out += c;
  }
  return out;
}

/** Nombre sin esquema ni comillas: «public."Habitos"» → «Habitos». */
export const nombreLimpio = (n) => {
  const partes = String(n).trim().split(".");
  return partes[partes.length - 1].replace(/^"|"$/g, "");
};

function partirNivelCero(cuerpo, sep = ",") {
  const partes = [];
  let nivel = 0;
  let actual = "";
  for (const c of cuerpo) {
    if (c === "(") nivel++;
    if (c === ")") nivel--;
    if (c === sep && nivel === 0) {
      partes.push(actual.trim());
      actual = "";
    } else actual += c;
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

const IDENT = String.raw`(?:"[^"]+"|[\w]+)(?:\.(?:"[^"]+"|[\w]+))?`;

export function leerEsquema(sql) {
  const limpio = limpiarSql(sql);
  const sentencias = partirNivelCero(limpio, ";");
  const tablas = new Map();
  const rls = new Set();
  const politicas = new Set();
  const abiertas = new Set();
  const indices = [];
  const enums = new Set();
  for (const st of sentencias) {
    const s = st.replace(/\s+/g, " ").trim();
    let m;
    if ((m = s.match(new RegExp(`^create (?:unlogged |temporary |temp )?table (?:if not exists )?(${IDENT}) ?\\((.*)\\)[^)]*$`, "i")))) {
      const nombre = nombreLimpio(m[1]);
      tablas.set(nombre, { nombre, crudo: m[1], ...leerCuerpo(m[2]) });
    } else if ((m = s.match(new RegExp(`^alter table (?:only )?(?:if exists )?(${IDENT}) enable row level security`, "i")))) {
      rls.add(nombreLimpio(m[1]));
    } else if ((m = s.match(new RegExp(`^create policy (?:"[^"]+"|\\w+) on (${IDENT})`, "i")))) {
      politicas.add(nombreLimpio(m[1]));
      // «using (true)» o «with check (true)» deja pasar a cualquiera: es una política que no protege nada.
      if (/\b(?:using|with check)\s*\(\s*\(?\s*true\s*\)?\s*\)/i.test(s)) abiertas.add(nombreLimpio(m[1]));
    } else if ((m = s.match(new RegExp(`^create (?:unique )?index (?:concurrently )?(?:if not exists )?(?:${IDENT} )?on (?:only )?(${IDENT})(?: using \\w+)? ?\\((.*)\\)`, "i")))) {
      const cols = partirNivelCero(m[2]).map((c) => nombreLimpio(c.split(" ")[0]));
      indices.push({ tabla: nombreLimpio(m[1]), columnas: cols });
    } else if ((m = s.match(new RegExp(`^create type (${IDENT}) as enum`, "i")))) {
      enums.add(nombreLimpio(m[1]).toLowerCase());
    }
  }
  return { tablas, rls, politicas, abiertas, indices, enums };
}

function leerCuerpo(cuerpo) {
  const columnas = [];
  const restricciones = [];
  for (const parte of partirNivelCero(cuerpo)) {
    if (/^(constraint|primary key|foreign key|unique|check|exclude)\b/i.test(parte)) restricciones.push(parte);
    else {
      const m = parte.match(/^("[^"]+"|[\w]+)\s+(.*)$/s);
      if (!m) continue;
      const resto = m[2];
      const tipo = (resto.match(/^([\w.]+(?:\s+(?:precision|varying|with(?:out)? time zone))*(?:\s*\([^)]*\))?(?:\[\])?)/i)?.[1] ?? "").toLowerCase();
      columnas.push({ nombre: m[1].replace(/^"|"$/g, ""), citado: m[1].startsWith('"'), tipo, resto });
    }
  }
  return { columnas, restricciones };
}

// ---------------------------------------------------------------------------------------------------------------
// Revisiones
// ---------------------------------------------------------------------------------------------------------------
const pedazos = (nombre) => nombre.toLowerCase().split(/_+/);
export const esDinero = (nombre) => pedazos(nombre).some((p) => PALABRAS_DINERO.includes(p));
export const quizaDinero = (nombre) => !esDinero(nombre) && pedazos(nombre).some((p) => PALABRAS_DINERO_AMBIGUAS.includes(p));
const esEntero = (tipo) => TIPOS_ENTEROS.includes(tipo.replace(/\s*\(.*$/, "").trim());

export function revisarEsquema(sql, { rls: pedirRls = false } = {}) {
  const e = leerEsquema(sql);
  const errores = [];
  const avisos = [];
  if (!e.tablas.size) errores.push("no encontré ningún «create table»");
  for (const t of e.tablas.values()) {
    const T = `tabla ${t.nombre}`;
    const cols = t.columnas;
    const restr = t.restricciones.join(" ").toLowerCase();
    // 1. Llave primaria
    const pkEnLinea = cols.some((c) => /\bprimary key\b/i.test(c.resto));
    if (!pkEnLinea && !/\bprimary key\b/.test(restr)) errores.push(`${T}: no tiene llave primaria`);
    // 2. Dinero
    const dinero = cols.filter((c) => esDinero(c.nombre));
    for (const c of dinero) {
      if (!esEntero(c.tipo)) errores.push(`${T}.${c.nombre}: el dinero va como entero en la unidad mínima (centavos), no «${c.tipo || "sin tipo"}»`);
    }
    const tieneMoneda = cols.some((c) => COLUMNAS_MONEDA.includes(c.nombre.toLowerCase()));
    if (dinero.length && !tieneMoneda) {
      errores.push(`${T}: guarda dinero pero no tiene columna «moneda» (o «currency»)`);
    }
    for (const c of cols.filter((x) => quizaDinero(x.nombre))) {
      if (!dinero.length && (!esEntero(c.tipo) || !tieneMoneda)) {
        avisos.push(`${T}.${c.nombre}: si guarda dinero, va como entero en centavos y con columna «moneda»; si es un conteo, ignora este aviso`);
      }
    }
    // 3. Llaves foráneas sin on delete
    const foraneas = [];
    for (const c of cols) {
      if (/\breferences\b/i.test(c.resto)) {
        foraneas.push(c.nombre);
        if (!/\bon delete\b/i.test(c.resto)) errores.push(`${T}.${c.nombre}: la llave foránea no dice qué pasa al borrar («on delete …»)`);
      }
    }
    for (const r of t.restricciones) {
      const m = r.match(/foreign key\s*\(([^)]*)\)/i);
      if (!m) continue;
      foraneas.push(...m[1].split(",").map((x) => nombreLimpio(x)));
      if (!/\bon delete\b/i.test(r)) errores.push(`${T}: la llave foránea (${m[1].trim()}) no dice qué pasa al borrar («on delete …»)`);
    }
    // 4. Seguridad por fila
    if (pedirRls) {
      if (!e.rls.has(t.nombre)) errores.push(`${T}: falta «alter table ${t.nombre} enable row level security»`);
      if (!e.politicas.has(t.nombre)) errores.push(`${T}: no tiene ninguna política («create policy … on ${t.nombre}»)`);
    }
    if (e.abiertas.has(t.nombre)) avisos.push(`${T}: una política dice «using (true)» o «with check (true)»: deja pasar a cualquiera; compara con el dueño (por ejemplo «auth.uid() = usuario_id»)`);
    // 5. timestamp sin zona
    for (const c of cols) {
      if (/^timestamp\b/.test(c.tipo) && !/with time zone/.test(c.tipo)) avisos.push(`${T}.${c.nombre}: usa «timestamptz»; sin zona las horas se corren entre países`);
    }
    // 6. Foránea sin índice (la primera columna de un índice, de la llave primaria o de un unique la cubre)
    const cubiertas = new Set(e.indices.filter((i) => i.tabla === t.nombre).map((i) => i.columnas[0]));
    for (const c of cols) if (/\b(primary key|unique)\b/i.test(c.resto)) cubiertas.add(c.nombre);
    for (const r of t.restricciones) {
      const m = r.match(/(?:primary key|unique)\s*\(([^)]*)\)/i);
      if (m) cubiertas.add(nombreLimpio(m[1].split(",")[0]));
    }
    for (const f of foraneas) if (!cubiertas.has(f)) avisos.push(`${T}.${f}: columna foránea sin índice (las búsquedas y los borrados se vuelven lentos)`);
    // 7. Fecha de creación
    if (!cols.some((c) => CREACION.includes(c.nombre.toLowerCase()))) avisos.push(`${T}: no tiene fecha de creación («creado_en» o «created_at»)`);
    // 8. Estado sin check ni enum
    for (const c of cols) {
      if (!COLUMNAS_ESTADO.includes(c.nombre.toLowerCase())) continue;
      const conCheck = /\bcheck\b/i.test(c.resto) || t.restricciones.some((r) => /\bcheck\b/i.test(r) && new RegExp(`\\b${c.nombre}\\b`, "i").test(r));
      const conEnum = e.enums.has(nombreLimpio(c.tipo));
      if (!conCheck && !conEnum) avisos.push(`${T}.${c.nombre}: un estado sin «check» ni tipo enumerado acepta cualquier palabra`);
    }
    // 9. Nombres
    const nombres = [{ n: t.nombre, citado: t.crudo.includes('"'), donde: T }, ...cols.map((c) => ({ n: c.nombre, citado: c.citado, donde: `${T}.${c.nombre}` }))];
    for (const { n, donde } of nombres) {
      if (!/^[a-z_][a-z0-9_]*$/.test(n)) avisos.push(`${donde}: usa minúsculas con guion bajo («${n}» obliga a usar comillas siempre)`);
      else if (RESERVADAS.includes(n)) avisos.push(`${donde}: «${n}» es palabra reservada de SQL; ponle otro nombre`);
    }
  }
  return { errores, avisos, tablas: [...e.tablas.keys()] };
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
  const o = { archivo: path.join("trabajo", "expediente", "esquema.sql"), rls: false, estricto: false, json: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--json") o.json = true;
    else if (a === "--rls") o.rls = true;
    else if (a === "--estricto") o.estricto = true;
    else if (a === "--archivo") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw usoMal("--archivo necesita una ruta");
      o.archivo = argv[++i];
    } else throw usoMal(`no conozco «${a}». Mira --help`);
  }
  return o;
}

function main(argv) {
  try {
    const o = leerArgs(argv);
    if (o.help) {
      process.stdout.write(AYUDA);
      return 0;
    }
    if (!fs.existsSync(o.archivo)) throw usoMal(`no existe ${o.archivo}`);
    const r = revisarEsquema(fs.readFileSync(o.archivo, "utf8"), { rls: o.rls });
    const pasa = r.errores.length === 0 && (!o.estricto || r.avisos.length === 0);
    if (o.json) process.stdout.write(JSON.stringify({ pasa, ...r }, null, 2) + "\n");
    else {
      console.log(`Tablas: ${r.tablas.join(", ") || "ninguna"}`);
      for (const e of r.errores) console.log(`ERROR  ${e}`);
      for (const a of r.avisos) console.log(`AVISO  ${a}`);
      console.log(pasa ? "Pasa." : "No pasa.");
    }
    return pasa ? 0 : 1;
  } catch (e) {
    console.error(`esquema.mjs: ${e.message}`);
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
