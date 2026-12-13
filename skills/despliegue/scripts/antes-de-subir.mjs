#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// antes-de-subir.mjs: junta todas las compuertas antes de una subida. NO despliega nada: solo corre las revisiones
// de las otras skills (como scripts hermanos) y dice si se puede pasar al plan de subida. Sale 0 solo si todo pasa.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const AYUDA = `antes-de-subir.mjs: la compuerta antes de subir tu réplica (no sube nada).

Uso:
  node antes-de-subir.mjs --destino vista-previa|produccion [--con-build] [--con-pruebas] [--anotar]
                          [--expediente trabajo/expediente] [--app clon] [--json]

Corre, en orden, las revisiones de las otras skills:
  1. matriz       reconocer/scripts/matriz.mjs              matriz de funciones válida
  2. paridad      paridad/scripts/paridad.mjs               vista-previa: para-probar-con-gente · produccion: para-lanzar
  3. fallos       pruebas/scripts/pruebas.mjs fallos        sin «bloquea» abierto (en produccion, tampoco «grave»)
     recorridos   pruebas/scripts/pruebas.mjs resumen       solo produccion: 100 % de recorridos vitales en «pasa»
  4. barrido      marca-propia/scripts/barrido.mjs          nada de la original en el código
  5. marca        marca-propia/scripts/barrido.mjs --revisar-marca
  6. candados     backend/scripts/candados.mjs              llaves, permisos y datos de cada quien
  7. solo-local   pruebas/scripts/solo-local.mjs            las pruebas no apuntan a sitios ajenos
  8. ficha        lanzamiento/scripts/ficha.mjs             solo si existe lanzamiento/ficha.json
  9. lista        despliegue/lista.md con todas las casillas marcadas (solo produccion)
  Opcionales: --con-build (npm run build en la app) · --con-pruebas (npm test en la app)
Un script hermano que falta cuenta como NO PASA. La variable ARQ_REPLICA_SKILLS cambia la carpeta de skills.

Opciones:
  --destino <d>       vista-previa o produccion (obligatorio)
  --expediente <dir>  carpeta del expediente (por defecto trabajo/expediente)
  --app <dir>         carpeta de la app (por defecto la de ruta.json, o clon)
  --con-build         corre npm run build dentro de la app
  --con-pruebas       corre npm test dentro de la app
  --anotar            agrega el resultado a <expediente>/despliegue/registro.md
  --json              salida en JSON
  --help              esta ayuda

Salida: 0 todo pasa · 1 algo no pasa · 2 error de uso.`;

// 3 minutos por compuerta: las revisiones tardan segundos; un build de una app chica, uno o dos minutos. Más que
// eso es que algo se colgó y vale más decirlo que esperar.
export const TIEMPO_MAXIMO_MS = 180_000;
export const DESTINOS = ["vista-previa", "produccion"];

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

export function carpetaSkills() {
  return process.env.ARQ_REPLICA_SKILLS ? path.resolve(process.env.ARQ_REPLICA_SKILLS) : path.resolve(AQUI, "..", "..");
}

// Casillas de Markdown: «- [x]» marcada, «- [ ]» pendiente.
export function revisarLista(texto) {
  const pendientes = [], marcadas = [];
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*[-*]\s*\[( |x|X)\]\s*(.*)$/);
    if (!m) continue;
    (m[1] === " " ? pendientes : marcadas).push(m[2].trim());
  }
  return { pendientes, marcadas };
}

export function compuertas({ destino, expediente, app }) {
  const prod = destino === "produccion";
  const E = ["--expediente", expediente];
  const A = ["--app", path.resolve(app)];
  const lista = [
    { id: "matriz", skill: "reconocer", script: "matriz.mjs", args: [...E], arregla: "reconocer" },
    { id: "paridad", skill: "paridad", script: "paridad.mjs", args: [...E, "--exige", prod ? "para-lanzar" : "para-probar-con-gente"], arregla: "construir (lo que falta) y paridad" },
    { id: "fallos", skill: "pruebas", script: "pruebas.mjs", args: ["fallos", ...E, ...(prod ? ["--sin-graves"] : [])], arregla: "construir o backend, y pruebas para confirmar" },
    // En producción no basta con «no hay fallos anotados»: cada recorrido vital debe tener su caso feliz en «pasa».
    ...(prod ? [{ id: "recorridos", skill: "pruebas", script: "pruebas.mjs", args: ["resumen", ...E, "--exige-todos"], arregla: "pruebas (correr los casos felices de los recorridos vitales)" }] : []),
    { id: "barrido", skill: "marca-propia", script: "barrido.mjs", args: [...E, ...A], arregla: "marca-propia" },
    { id: "marca", skill: "marca-propia", script: "barrido.mjs", args: [...E, "--revisar-marca", ...(prod ? ["--produccion"] : [])], arregla: "marca-propia" },
    // candados.mjs no lee el expediente: recibe la app y la raíz del proyecto (dos carpetas arriba del expediente).
    { id: "candados", skill: "backend", script: "candados.mjs", args: [...A, "--proyecto", path.resolve(expediente, "..", "..")], arregla: "backend" },
    { id: "solo-local", skill: "pruebas", script: "solo-local.mjs", args: [...E, ...A], arregla: "pruebas" },
  ];
  const ficha = path.join(expediente, "lanzamiento", "ficha.json");
  lista.push(fs.existsSync(ficha)
    ? { id: "ficha", skill: "lanzamiento", script: "ficha.mjs", args: ["--archivo", ficha, ...E], arregla: "lanzamiento" }
    : { id: "ficha", saltada: "no hay lanzamiento/ficha.json (sin app de celular)", arregla: "lanzamiento" });
  return lista;
}

function ultimas(texto, n = 6) {
  return String(texto ?? "").trim().split(/\r?\n/).filter(Boolean).slice(-n).join("\n");
}

export function correrCompuertas({ destino, expediente, app, conBuild = false, conPruebas = false }) {
  const skills = carpetaSkills();
  const resultados = [];
  for (const c of compuertas({ destino, expediente, app })) {
    if (c.saltada) { resultados.push({ id: c.id, resultado: "saltada", detalle: c.saltada, arregla: c.arregla }); continue; }
    const ruta = path.join(skills, c.skill, "scripts", c.script);
    if (!fs.existsSync(ruta)) {
      resultados.push({ id: c.id, resultado: "no pasa", detalle: `no se pudo comprobar: falta la skill ${c.skill} (${path.join(c.skill, "scripts", c.script)})`, arregla: `instala o exporta la skill ${c.skill}` });
      continue;
    }
    const r = spawnSync(process.execPath, [ruta, ...c.args], { encoding: "utf8", timeout: TIEMPO_MAXIMO_MS });
    const pasa = r.status === 0;
    const detalle = r.error ? `no terminó: ${r.error.message}` : pasa ? "" : ultimas(r.stdout + "\n" + r.stderr);
    resultados.push({ id: c.id, resultado: pasa ? "pasa" : "no pasa", codigo: r.status, detalle, arregla: c.arregla });
  }
  if (destino === "produccion") {
    const archivo = path.join(expediente, "despliegue", "lista.md");
    if (!fs.existsSync(archivo)) resultados.push({ id: "lista", resultado: "no pasa", detalle: "no existe despliegue/lista.md (la lista de producción)", arregla: "despliegue (paso 3)" });
    else {
      const { pendientes, marcadas } = revisarLista(fs.readFileSync(archivo, "utf8"));
      const pasa = pendientes.length === 0 && marcadas.length > 0;
      resultados.push({ id: "lista", resultado: pasa ? "pasa" : "no pasa", detalle: pasa ? "" : pendientes.length ? `faltan por marcar: ${pendientes.join(" · ")}` : "la lista no tiene casillas", arregla: "despliegue (paso 3: las marca la persona)" });
    }
  }
  for (const [activo, id, args] of [[conBuild, "build", ["run", "build"]], [conPruebas, "pruebas-del-proyecto", ["test"]]]) {
    if (!activo) continue;
    if (!fs.existsSync(path.join(app, "package.json"))) { resultados.push({ id, resultado: "no pasa", detalle: `no hay package.json en ${app}`, arregla: "construir" }); continue; }
    const r = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", args, { cwd: app, encoding: "utf8", timeout: TIEMPO_MAXIMO_MS });
    resultados.push({ id, resultado: r.status === 0 ? "pasa" : "no pasa", codigo: r.status, detalle: r.status === 0 ? "" : ultimas((r.stdout ?? "") + "\n" + (r.stderr ?? "") + (r.error ? r.error.message : "")), arregla: id === "build" ? "construir" : "pruebas" });
  }
  return { destino, pasa: resultados.every((r) => r.resultado !== "no pasa"), compuertas: resultados };
}

function tabla(r) {
  const l = ["| Compuerta | Resultado | Qué skill lo arregla |", "|---|---|---|"];
  for (const c of r.compuertas) l.push(`| ${c.id} | ${c.resultado}${c.resultado === "saltada" ? ` (${c.detalle})` : ""} | ${c.resultado === "no pasa" ? c.arregla : ""} |`);
  return l.join("\n");
}

// Fecha y hora LOCALES de la compu, no UTC: con toISOString(), en México después de las 18:00 (21:00 en Argentina)
// ya sale la fecha de mañana. Mismo par de funciones en cada script que fecha algo, para que cada skill viaje sola.
const dosCifras = (n) => String(n).padStart(2, "0");
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
export const horaLocal = (d = new Date()) => `${dosCifras(d.getHours())}:${dosCifras(d.getMinutes())}`;

function anotar(expediente, r) {
  const archivo = path.join(expediente, "despliegue", "registro.md");
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  if (!fs.existsSync(archivo)) fs.writeFileSync(archivo, "# Registro de despliegue\n");
  const ahora = new Date();
  const fecha = `${hoyLocal(ahora)} ${horaLocal(ahora)}`;
  fs.appendFileSync(archivo, `\n## ${fecha} · compuerta ${r.destino}: ${r.pasa ? "pasa" : "no pasa"}\n\n${tabla(r)}\n`);
}

function carpetaApp(expediente) {
  try { return JSON.parse(fs.readFileSync(path.join(expediente, "ruta.json"), "utf8")).carpeta_app || "clon"; } catch { return "clon"; }
}

function parsearArgs(argv) {
  const conValor = new Set(["--destino", "--expediente", "--app"]);
  const banderas = new Set(["--con-build", "--con-pruebas", "--anotar", "--json", "--help"]);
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
  if (!DESTINOS.includes(o.destino)) { console.error("Error: --destino va con vista-previa o produccion"); return 2; }
  const app = o.app ?? carpetaApp(o.expediente);
  const r = correrCompuertas({ destino: o.destino, expediente: o.expediente, app, conBuild: !!o["con-build"], conPruebas: !!o["con-pruebas"] });
  if (o.anotar) anotar(o.expediente, r);
  if (o.json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(tabla(r));
    for (const c of r.compuertas.filter((x) => x.resultado === "no pasa")) console.log(`\n${c.id}: ${c.detalle}`);
    console.log(r.pasa ? `\nCompuerta en verde para ${o.destino}. Siguiente: enseñar el plan de subida y esperar el «sí».` : `\nNo pasa: no se sube nada. Arregla lo de arriba con la skill que dice cada fila y vuelve a correr esto.`);
  }
  return r.pasa ? 0 : 1;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
