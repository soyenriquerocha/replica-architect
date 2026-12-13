#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// barrido.mjs: busca en el código de tu réplica restos de la app original (nombre, dominio, colores, tipografías,
// imágenes) usando trabajo/expediente/marca.json. Solo lee; nunca cambia archivos. Sin red.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { evaluar, normalizar } from "./nombres.mjs";

const AYUDA = `barrido.mjs: que no quede nada de la original en tu código.

Uso:
  node barrido.mjs [--app clon] [--config trabajo/expediente/marca.json] [--archivos a,b]
                   [--solo nombres|dominios|colores|fuentes|imagenes] [--todo] [--tolerancia-color 6]
                   [--revisar-marca [--produccion]] [--json]

Lee marca.json («evitar»: nombres, dominios, colores, fuentes; «permitidos»: { ruta, motivo }; «excepciones»:
{ texto, motivo }) y recorre la app:
  nombres    el nombre de la original como palabra o pedazo de camelCase, con o sin separador entre sus partes
             (HabiTrek, habi_trek, HabitrekButton), también en nombres de archivo y de carpeta. No marca palabras
             que solo lo contienen (canvas no es Canva) ni usos técnicos comunes (linear-gradient, font-medium).
             Un nombre de 6 letras o más pegado en minúsculas a otra palabra (habitrekclone, clonhabitrek) es
             aviso, y error en el nombre, slug o identificador de package.json, app.json y otros manifiestos
  dominios   el dominio y sus subdominios, en URLs, correos y listas de permisos
  colores    #rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl(): igual = error; cercano (ΔE ≤ 6) = aviso
  fuentes    tipografías de la original en font-family, @font-face o importaciones
  imagenes   imágenes idénticas (sha256) a las capturas de referencia/
Salta dependencias, builds, candados de paquetes, binarios, archivos de más de 1.5 MB y las carpetas trabajo/,
memoria/, .arquitecto/ y .claude/ (ahí el nombre de la original sí puede estar), salvo con --todo. Si la app vive
en la raíz del proyecto, salta también CLAUDE.md, ESTADO.md, env.example y .mcp.json de la raíz (los escribió
empezar).

Opciones:
  --app <dir>             carpeta de la app (por defecto la de ruta.json, o clon)
  --config <json>         marca.json (por defecto <expediente>/marca.json)
  --expediente <dir>      carpeta del expediente (por defecto trabajo/expediente)
  --referencia <dir>      capturas de la original (por defecto <expediente>/referencia)
  --archivos a,b          revisa solo esos archivos
  --solo <tipo>           revisa solo un tipo
  --todo                  no salta trabajo/, memoria/, .arquitecto/ ni .claude/
  --tolerancia-color <n>  ΔE para el aviso de color cercano (0 lo apaga)
  --revisar-marca         revisa marca.json: hay nombre propio (no «provisional» ni otro relleno), y ni el nombre ni la etiqueta
                          de tus dominios se parecen al nombre o al dominio de la original (misma medida que
                          nombres.mjs: letras y sonido)
  --produccion            con --revisar-marca: exige además propia.dominios con al menos uno, y evitar.colores
                          lleno o «evitar.sin_color_de_marca»: true si la original de verdad no tiene color propio
  --json                  salida en JSON
  --help                  esta ayuda

Salida: 0 limpio · 1 encontró algo (cualquier error) · 2 error de uso.`;

// ΔE (CIE76) de 6 o menos se lee como «el mismo color de marca» de un vistazo; bajo 2 el ojo casi no distingue.
export const TOLERANCIA_COLOR = 6;
// 1.5 MB: un archivo de código escrito a mano casi nunca pasa de eso; lo más grande es generado o un recurso.
export const MAX_BYTES = 1.5 * 1024 * 1024;
// Un nombre de 3 letras o menos coincide por accidente con casi todo: exige palabra completa.
export const LETRAS_PALABRA_COMPLETA = 3;
// Desde 6 letras, el nombre pegado en minúsculas a otra palabra («habitrekclone», «clonhabitrek») casi nunca es
// casualidad: se reporta como aviso. Con 5 o menos («canva» en «canvas») daría demasiados falsos positivos.
export const LETRAS_SUBCADENA = 6;
// Nombres de app que también son palabras corrientes de 6 letras o más: pegados a otra palabra son casi siempre la
// palabra, no la app (signals, squares, mediums). Para ellos solo cuenta la coincidencia con borde.
export const PALABRAS_CORRIENTES = new Set(["calendar", "journal", "linear", "medium", "notion", "planner", "reminders", "signal", "square", "streaks", "things"]);
// Archivos de manifiesto donde el nombre del paquete o de la app identifica tu producto: ahí la subcadena es error.
const MANIFIESTOS = new Set(["package.json", "app.json", "app.config.json", "manifest.json", "manifest.webmanifest", "capacitor.config.json", "Info.plist", "build.gradle", "AndroidManifest.xml"]);
const CLAVE_DE_IDENTIDAD = /["']?(?:name|slug|scheme|bundleIdentifier|package|applicationId|appId|short_name|displayName|CFBundleIdentifier|CFBundleName)["']?\s*[:=>]/;
// Carpetas que no son tu código (nuestra lista, en nuestro orden).
export const CARPETAS_SALTADAS = ["node_modules", ".git", ".next", ".expo", ".vercel", ".turbo", "dist", "build", "out", "coverage", ".cache", "Pods", ".gradle", ".respaldo"];
// Carpetas del agente: ahí se habla de la original a propósito.
export const CARPETAS_DEL_AGENTE = ["trabajo", "memoria", ".arquitecto", ".claude"];
// Archivos que el instalador de empezar deja en la raíz del proyecto y que nombran a la original a propósito. Solo se
// saltan cuando la app vive en la raíz del proyecto (CARPETA_APP = «.»); dentro de clon/ un CLAUDE.md sí cuenta.
export const ARCHIVOS_DEL_AGENTE = ["CLAUDE.md", "ESTADO.md", "env.example", ".mcp.json"];
// Candados de paquetes (los escribe la computadora, no tú), en orden alfabético por gestor.
const CANDADOS = new Set(["bun.lock", "bun.lockb", "Cargo.lock", "composer.lock", "Gemfile.lock", "package-lock.json", "Podfile.lock", "poetry.lock", "pnpm-lock.yaml", "yarn.lock"]);
// Imágenes que se comparan por huella (sha256) contra referencia/, en orden alfabético.
const EXT_IMAGEN = new Set([".avif", ".bmp", ".gif", ".ico", ".jpeg", ".jpg", ".png", ".svg", ".webp"]);
const TIPOS = ["nombres", "dominios", "colores", "fuentes", "imagenes"];

// ---- CSV común (no lo usa el barrido, pero todos los scripts de la serie lo exportan igual) ----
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

export const sinAcentos = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "");
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const valido = (v) => typeof v === "string" && v.trim() !== "" && !v.trim().startsWith("[FALTA");

// Parte un nombre en pedazos: cambios de mayúscula, espacios, guiones, guiones bajos, puntos y cifras.
export function pedazos(nombre) {
  return sinAcentos(nombre)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)|(\d)([A-Za-z])/g, (m, a, b, c, d) => (a ? `${a} ${b}` : `${c} ${d}`))
    .split(/[\s_.\-]+/)
    .filter(Boolean)
    .map((p) => p.toLowerCase());
}

// Patrón del nombre. Se aplica sobre texto sin acentos. Reglas:
// - Entre pedazos del nombre («Habi» y «Trek» en «HabiTrek») acepta un separador o ninguno: habitrek, habi_trek,
//   Habi Trek, HabiTrek. Dentro de un pedazo, ninguno: así «una vida sana» no es «Asana».
// - Pide borde a los dos lados: que no haya letra pegada, o que sea un borde de camelCase (useHabitrek,
//   HabitrekButton). Así «canvas» no es «Canva», «tuberia» no es «Uber» y «bloom» no es «Loom».
// - Mayúsculas y minúsculas dan igual dentro del nombre; el borde de camelCase sí las mira, por eso no se usa la
//   bandera «i» (con ella \p{Lu} también casaría minúsculas).
export function patronNombre(nombre) {
  const p = pedazos(nombre);
  if (!p.length) return null;
  const letra = (c) => (c.toLowerCase() !== c.toUpperCase() ? `[${escapar(c.toLowerCase())}${escapar(c.toUpperCase())}]` : escapar(c));
  const cuerpo = p.map((pz) => [...pz].map(letra).join("")).join("[\\s_.\\-]?");
  const inicio = "(?:(?<!\\p{L})|(?<=\\p{Ll})(?=\\p{Lu}))";
  const fin = p.join("").length <= LETRAS_PALABRA_COMPLETA ? "(?![\\p{L}\\p{N}])" : "(?:(?!\\p{L})|(?<=\\p{Ll})(?=\\p{Lu}))";
  return new RegExp(`${inicio}${cuerpo}${fin}`, "gu");
}

// Usos técnicos comunes de palabras que también son nombres de apps (Linear, Medium, Zoom). Se ignoran siempre;
// lo demás se declara en marca.json → «excepciones» (texto exacto que contiene el nombre, con su motivo).
export const EXCEPCIONES_COMUNES = [
  /(?:repeating-)?linear-gradient/gi, // CSS: degradado lineal
  /ease-linear|animation-timing-function\s*:\s*linear|transition-timing-function\s*:\s*linear/gi, // CSS/Tailwind: curva lineal
  /font-medium|font-weight\s*:\s*["']?medium/gi, // CSS/Tailwind: grosor de letra
  /(?:^|[;{\s])zoom\s*:/gi, // CSS: propiedad zoom
];

// Rangos [inicio, fin) de la línea que cubren las excepciones comunes y las de marca.json.
export function rangosExcepcion(linea, excepciones = []) {
  const rangos = [];
  for (const re of EXCEPCIONES_COMUNES) {
    re.lastIndex = 0;
    for (const m of linea.matchAll(re)) rangos.push([m.index, m.index + m[0].length]);
  }
  const baja = linea.toLowerCase();
  for (const ex of excepciones) {
    const t = sinAcentos(ex).toLowerCase();
    if (!t) continue;
    for (let i = baja.indexOf(t); i !== -1; i = baja.indexOf(t, i + 1)) rangos.push([i, i + t.length]);
  }
  return rangos;
}

// ¿El patrón cae en la línea fuera de toda excepción?
export function nombreEn(linea, re, excepciones = []) {
  re.lastIndex = 0;
  const rangos = rangosExcepcion(linea, excepciones);
  for (const m of linea.matchAll(re)) {
    const a = m.index, b = m.index + m[0].length;
    if (!rangos.some(([x, y]) => a >= x && b <= y)) return true;
  }
  return false;
}

/** El nombre como una sola tira en minúsculas, si es largo y no es palabra corriente; si no, null. */
export function subcadenaDe(nombre) {
  const s = pedazos(nombre).join("");
  return s.length >= LETRAS_SUBCADENA && !PALABRAS_CORRIENTES.has(s) ? s : null;
}

/** ¿La tira aparece pegada a otras letras en la línea (habitrekclone), fuera de las excepciones? */
export function subcadenaEn(linea, sub, excepciones = []) {
  if (!sub) return false;
  const baja = linea.toLowerCase();
  const rangos = rangosExcepcion(linea, excepciones);
  for (let i = baja.indexOf(sub); i !== -1; i = baja.indexOf(sub, i + 1)) {
    if (!rangos.some(([x, y]) => i >= x && i + sub.length <= y)) return true;
  }
  return false;
}

export function patronDominio(dominio) {
  const host = String(dominio).trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/:].*$/, "");
  if (!host) return null;
  return new RegExp(`(?<![a-z0-9-])(?:[a-z0-9-]+\\.)*${escapar(host)}(?![a-z0-9-])`, "gi");
}

// ---- colores ----
export function hexARgb(hex) {
  let h = hex.replace(/^#/, "").toLowerCase();
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join("");
  else if (h.length === 6 || h.length === 8) h = h.slice(0, 6);
  else return null;
  if (!/^[0-9a-f]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function hslARgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
// Encuentra colores escritos en una línea: devuelve [{ texto, rgb }].
export function coloresEn(linea) {
  const out = [];
  for (const m of linea.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z])/g)) {
    const rgb = hexARgb(m[0]);
    if (rgb) out.push({ texto: m[0], rgb });
  }
  for (const m of linea.matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/gi)) out.push({ texto: m[0] + ")", rgb: [m[1], m[2], m[3]].map(Number) });
  for (const m of linea.matchAll(/hsla?\(\s*(\d{1,3}(?:\.\d+)?)(?:deg)?[\s,]+(\d{1,3}(?:\.\d+)?)%[\s,]+(\d{1,3}(?:\.\d+)?)%/gi)) out.push({ texto: m[0] + ")", rgb: hslARgb(Number(m[1]), Number(m[2]), Number(m[3])) });
  return out;
}
function aLab([r, g, b]) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
export function deltaE(a, b) {
  const [l1, a1, b1] = aLab(a), [l2, a2, b2] = aLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

// ---- configuración ----
export function leerMarca(ruta) {
  const m = JSON.parse(fs.readFileSync(ruta, "utf8"));
  const lista = (v) => (Array.isArray(v) ? v.filter(valido) : []);
  const evitar = m.evitar ?? {};
  const permitidos = [];
  const excepciones = [];
  const avisos = [];
  for (const p of Array.isArray(m.permitidos) ? m.permitidos : []) {
    if (p && valido(p.ruta) && valido(p.motivo)) permitidos.push({ ruta: p.ruta.replace(/\\/g, "/").replace(/^\.\//, ""), motivo: p.motivo });
    else avisos.push(`permitido sin motivo no vale: ${JSON.stringify(p)}`);
  }
  // «excepciones»: [{ texto: "linear-scale", motivo: "nombre de una función de la librería de gráficas" }]. Exenta
  // solo ese texto exacto, en cualquier archivo; el resto del archivo se sigue revisando.
  for (const x of Array.isArray(m.excepciones) ? m.excepciones : []) {
    if (x && valido(x.texto) && valido(x.motivo)) excepciones.push(x.texto);
    else avisos.push(`excepción sin texto o sin motivo no vale: ${JSON.stringify(x)}`);
  }
  return {
    propia: m.propia ?? {},
    evitar: { nombres: lista(evitar.nombres), dominios: lista(evitar.dominios), colores: lista(evitar.colores), fuentes: lista(evitar.fuentes), sinColor: evitar.sin_color_de_marca === true },
    permitidos,
    excepciones,
    avisos,
  };
}

function permitido(rel, permitidos) {
  return permitidos.some((p) => rel === p.ruta || (p.ruta.endsWith("/") && rel.startsWith(p.ruta)) || rel.startsWith(p.ruta + "/"));
}

function* recorrer(dir, base, todo) {
  let entradas;
  try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entradas.sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(dir, e.name);
    const rel = path.relative(base, abs).split(path.sep).join("/");
    if (e.isDirectory()) {
      if (CARPETAS_SALTADAS.includes(e.name)) continue;
      if (!todo && CARPETAS_DEL_AGENTE.includes(e.name)) continue;
      yield { abs, rel, carpeta: true };
      yield* recorrer(abs, base, todo);
    } else if (e.isFile()) yield { abs, rel, carpeta: false };
  }
}

const sha = (ruta) => crypto.createHash("sha256").update(fs.readFileSync(ruta)).digest("hex");

export function barrer({ app, marca, referencia, archivos, solo, todo = false, tolerancia = TOLERANCIA_COLOR, raizProyecto }) {
  const excepciones = marca.excepciones ?? [];
  // Con la app en la raíz del proyecto, los archivos que escribió el instalador no son código de la app.
  const appEnRaiz = !todo && raizProyecto && path.resolve(app) === path.resolve(raizProyecto);
  const hallazgos = [];
  const tipos = solo ? [solo] : TIPOS;
  const usa = (t) => tipos.includes(t);
  const nombres = marca.evitar.nombres.map((n) => ({ n, re: patronNombre(n), sub: subcadenaDe(n) })).filter((x) => x.re);
  const dominios = marca.evitar.dominios.map((d) => ({ d, re: patronDominio(d) })).filter((x) => x.re);
  const colores = marca.evitar.colores.map((c) => ({ c, rgb: hexARgb(c) ?? coloresEn(c)[0]?.rgb })).filter((x) => x.rgb);
  const fuentes = marca.evitar.fuentes.map((f) => ({ f, re: new RegExp(pedazos(f).map(escapar).join("[\\s_+\\-]*"), "i") }));
  const hashes = new Map();
  if (usa("imagenes") && referencia && fs.existsSync(referencia)) {
    for (const x of recorrer(referencia, referencia, true)) if (!x.carpeta) hashes.set(sha(x.abs), x.rel);
  }
  const anotar = (h) => hallazgos.push(h);
  const lista = archivos
    ? archivos.map((a) => ({ abs: path.resolve(a), rel: path.relative(app, path.resolve(a)).split(path.sep).join("/"), carpeta: false }))
    : [...recorrer(app, app, todo)];
  for (const x of lista) {
    if (permitido(x.rel, marca.permitidos)) continue;
    if (appEnRaiz && !x.carpeta && ARCHIVOS_DEL_AGENTE.includes(x.rel)) continue;
    if (appEnRaiz && CARPETAS_DEL_AGENTE.includes(x.rel.split("/")[0])) continue;
    const nombreArchivo = sinAcentos(path.basename(x.rel));
    if (usa("nombres")) {
      for (const { n, re, sub } of nombres) {
        if (nombreEn(nombreArchivo, re, excepciones)) anotar({ tipo: "nombres", gravedad: "error", archivo: x.rel, linea: 0, texto: path.basename(x.rel), detalle: `el ${x.carpeta ? "nombre de carpeta" : "nombre de archivo"} trae «${n}»` });
        else if (subcadenaEn(nombreArchivo, sub, excepciones)) anotar({ tipo: "nombres", gravedad: "aviso", archivo: x.rel, linea: 0, texto: path.basename(x.rel), detalle: `el ${x.carpeta ? "nombre de carpeta" : "nombre de archivo"} trae «${n}» pegado a otra palabra` });
      }
    }
    if (x.carpeta) continue;
    if (CANDADOS.has(path.basename(x.abs))) continue;
    let st;
    try { st = fs.statSync(x.abs); } catch { continue; }
    const ext = path.extname(x.abs).toLowerCase();
    if (usa("imagenes") && EXT_IMAGEN.has(ext) && hashes.size) {
      const origen = hashes.get(sha(x.abs));
      if (origen) anotar({ tipo: "imagenes", gravedad: "error", archivo: x.rel, linea: 0, texto: path.basename(x.rel), detalle: `esta imagen es idéntica a referencia/${origen}: es una captura o un recurso de la original` });
    }
    if (st.size > MAX_BYTES) continue;
    const buf = fs.readFileSync(x.abs);
    if (buf.includes(0)) continue; // binario
    const lineas = buf.toString("utf8").split(/\r?\n/);
    lineas.forEach((linea, i) => {
      const plana = sinAcentos(linea);
      const n = i + 1;
      const corto = linea.trim().slice(0, 160);
      if (usa("nombres")) for (const { n: nom, re, sub } of nombres) {
        if (nombreEn(plana, re, excepciones)) anotar({ tipo: "nombres", gravedad: "error", archivo: x.rel, linea: n, texto: corto, detalle: `trae el nombre «${nom}»` });
        else if (subcadenaEn(plana, sub, excepciones)) {
          // En el nombre, el slug o el identificador de un manifiesto es tu producto: error. En lo demás, aviso.
          const identidad = MANIFIESTOS.has(path.basename(x.rel)) && CLAVE_DE_IDENTIDAD.test(linea);
          anotar({ tipo: "nombres", gravedad: identidad ? "error" : "aviso", archivo: x.rel, linea: n, texto: corto, detalle: identidad ? `el nombre o identificador de la app trae «${nom}» pegado a otra palabra` : `trae «${nom}» pegado a otra palabra (¿${sub}…?): revisa si es un resto de la original` });
        }
      }
      if (usa("dominios")) for (const { d, re } of dominios) { re.lastIndex = 0; if (re.test(plana)) anotar({ tipo: "dominios", gravedad: "error", archivo: x.rel, linea: n, texto: corto, detalle: `trae el dominio ${d}` }); }
      if (usa("colores") && colores.length) {
        for (const enc of coloresEn(linea)) {
          for (const { c, rgb } of colores) {
            const igual = enc.rgb.every((v, k) => v === rgb[k]);
            const de = igual ? 0 : deltaE(enc.rgb, rgb);
            if (igual) anotar({ tipo: "colores", gravedad: "error", archivo: x.rel, linea: n, texto: corto, detalle: `${enc.texto} es el color ${c} de la original` });
            else if (tolerancia > 0 && de <= tolerancia) anotar({ tipo: "colores", gravedad: "aviso", archivo: x.rel, linea: n, texto: corto, detalle: `${enc.texto} se ve casi igual a ${c} (ΔE ${de.toFixed(1)})` });
          }
        }
      }
      if (usa("fuentes") && /font|@import|import\s|require\(|typeface|tipograf/i.test(linea)) {
        for (const { f, re } of fuentes) if (re.test(plana)) anotar({ tipo: "fuentes", gravedad: "error", archivo: x.rel, linea: n, texto: corto, detalle: `usa la tipografía ${f} de la original` });
      }
    });
  }
  return hallazgos;
}

// «provisional», «(provisional)», «Provisional 2»… (el relleno que deja empezar) y los otros rellenos de siempre
// («por definir», «pendiente», «sin nombre», «(supuesto)», «por decidir») no cuentan como marca.
export const esProvisional = (v) => {
  const t = sinAcentos(String(v ?? "")).trim();
  return /^\W*provisional\b/i.test(t) || /^\W*(?:por definir|por decidir|pendiente|sin nombre|supuesto)\W*$/i.test(t);
};

// Etiqueta principal de un dominio: «app.mi-tilde.com.mx» → «mi-tilde» (se quitan www, el TLD y los de dos letras).
export function etiquetaDominio(d) {
  const host = String(d).trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/:].*$/, "");
  const partes = host.split(".").filter(Boolean);
  if (partes.length < 2) return partes[0] ?? "";
  let fin = partes.length - 1;
  if (fin >= 2 && partes[fin].length === 2 && partes[fin - 1].length <= 3) fin--; // .com.mx, .co.uk
  return partes[fin - 1];
}

// ¿«texto» choca con el nombre evitado «n»? Contenerlo como palabra o pedazo, o parecerse por letras o sonido.
function choque(texto, n) {
  const re = patronNombre(n);
  if (re && nombreEn(sinAcentos(texto), re)) return { gravedad: "error", motivo: `contiene «${n}»` };
  const sub = subcadenaDe(n) ?? (normalizar(n).length >= 4 ? normalizar(n) : null);
  if (sub && normalizar(texto).includes(sub)) return { gravedad: "error", motivo: `contiene «${n}»` };
  const ev = evaluar(n, texto);
  if (ev.veredicto === "descartado") return { gravedad: "error", motivo: `se parece demasiado a «${n}» (letras ${ev.letras}, sonido ${ev.sonido})` };
  if (ev.veredicto === "dudoso") return { gravedad: "aviso", motivo: `se parece algo a «${n}» (letras ${ev.letras}, sonido ${ev.sonido})` };
  return null;
}

export function revisarMarca(marca, raizProyecto, { produccion = false } = {}) {
  const hallazgos = [];
  const nombre = marca.propia?.nombre;
  // Lo que hay que evitar: los nombres y también la etiqueta de cada dominio de la original (habitrek.example → habitrek).
  const vistos = new Set();
  const evitados = [...marca.evitar.nombres, ...marca.evitar.dominios.map(etiquetaDominio).filter((x) => x.length >= 3)]
    .filter((n) => { const k = normalizar(n); if (!k || vistos.has(k)) return false; vistos.add(k); return true; });
  if (!valido(nombre) || esProvisional(nombre)) hallazgos.push({ tipo: "marca", gravedad: "error", detalle: "marca.json no tiene propia.nombre (sigue en [FALTA] o en un relleno como «provisional» o «por definir»): elige el nombre con la skill marca-propia" });
  else {
    for (const n of evitados) {
      const c = choque(nombre, n);
      if (c) hallazgos.push({ tipo: "marca", gravedad: c.gravedad, detalle: `tu nombre «${nombre}» ${c.motivo}` });
    }
  }
  const propios = (Array.isArray(marca.propia?.dominios) ? marca.propia.dominios : []).filter(valido);
  for (const d of propios) {
    for (const e of marca.evitar.dominios) {
      const re = patronDominio(e);
      if (re && re.test(d.toLowerCase())) hallazgos.push({ tipo: "marca", gravedad: "error", detalle: `tu dominio ${d} cae dentro de ${e}` });
    }
    const etiqueta = etiquetaDominio(d);
    for (const n of evitados) {
      const c = etiqueta && choque(etiqueta, n);
      if (c) hallazgos.push({ tipo: "marca", gravedad: c.gravedad, detalle: `tu dominio ${d}: «${etiqueta}» ${c.motivo}` });
    }
  }
  if (produccion) {
    if (!propios.length) hallazgos.push({ tipo: "marca", gravedad: "error", detalle: "para producción, propia.dominios necesita al menos tu dominio: sin él no se puede comprobar que no choca con la original" });
    if (!marca.evitar.colores.length && !marca.evitar.sinColor) hallazgos.push({ tipo: "marca", gravedad: "error", detalle: "para producción, evitar.colores está vacío: anota los colores de la original, o pon «sin_color_de_marca»: true en evitar si de verdad no tiene uno propio" });
  }
  const gi = path.join(raizProyecto, ".gitignore");
  const texto = fs.existsSync(gi) ? fs.readFileSync(gi, "utf8") : "";
  if (!/trabajo\/expediente\/referencia/.test(texto)) hallazgos.push({ tipo: "marca", gravedad: "aviso", detalle: ".gitignore no trae trabajo/expediente/referencia/: las capturas de la original podrían subirse a git" });
  return hallazgos;
}

function parsearArgs(argv) {
  const conValor = new Set(["--app", "--config", "--expediente", "--referencia", "--archivos", "--solo", "--tolerancia-color"]);
  const banderas = new Set(["--todo", "--revisar-marca", "--produccion", "--json", "--help"]);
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

function carpetaApp(expediente) {
  try { return JSON.parse(fs.readFileSync(path.join(expediente, "ruta.json"), "utf8")).carpeta_app || "clon"; } catch { return "clon"; }
}

function principal(argv) {
  let o;
  try { o = parsearArgs(argv); } catch (e) { console.error(`Error: ${e.message}`); return 2; }
  if (o.help) { console.log(AYUDA); return 0; }
  if (o.solo && !TIPOS.includes(o.solo)) { console.error(`Error: --solo va con ${TIPOS.join(", ")}`); return 2; }
  const tolerancia = o["tolerancia-color"] !== undefined ? Number(o["tolerancia-color"]) : TOLERANCIA_COLOR;
  if (!Number.isFinite(tolerancia) || tolerancia < 0) { console.error("Error: --tolerancia-color necesita un número de 0 en adelante"); return 2; }
  const config = o.config ?? path.join(o.expediente, "marca.json");
  if (!fs.existsSync(config)) { console.error(`Error: no encuentro ${config}. La skill marca-propia (o empezar) lo crea.`); return 2; }
  let marca;
  try { marca = leerMarca(config); } catch (e) { console.error(`Error: ${config} no es JSON válido: ${e.message}`); return 2; }
  const app = path.resolve(o.app ?? carpetaApp(o.expediente));
  const hallazgos = [];
  if (o.produccion && !o["revisar-marca"]) { console.error("Error: --produccion va con --revisar-marca"); return 2; }
  if (o["revisar-marca"]) hallazgos.push(...revisarMarca(marca, path.resolve(o.expediente, "..", ".."), { produccion: !!o.produccion }));
  else {
    // Sin nada que buscar, «limpio» no diría nada: se avisa para que no se lea como aprobado.
    const tipos = o.solo ? [o.solo] : TIPOS;
    if (tipos.includes("colores") && !marca.evitar.colores.length && !marca.evitar.sinColor) hallazgos.push({ tipo: "config", gravedad: "aviso", detalle: "evitar.colores está vacío: no revisé ningún color" });
    if (tipos.includes("fuentes") && !marca.evitar.fuentes.length) hallazgos.push({ tipo: "config", gravedad: "aviso", detalle: "evitar.fuentes está vacío: no revisé ninguna tipografía" });
    if (!o.archivos && !fs.existsSync(app)) { console.error(`Error: no encuentro la carpeta de la app ${app} (usa --app)`); return 2; }
    const archivos = o.archivos ? o.archivos.split(",").map((s) => s.trim()).filter(Boolean) : null;
    hallazgos.push(...barrer({ app, marca, referencia: o.referencia ?? path.join(o.expediente, "referencia"), archivos, solo: o.solo, todo: !!o.todo, tolerancia, raizProyecto: path.resolve(o.expediente, "..", "..") }));
  }
  const errores = hallazgos.filter((h) => h.gravedad === "error").length;
  const avisos = [...marca.avisos.map((detalle) => ({ tipo: "config", gravedad: "aviso", detalle })), ...hallazgos.filter((h) => h.gravedad === "aviso")];
  if (o.json) console.log(JSON.stringify({ pasa: errores === 0, errores, avisos: avisos.length, hallazgos: [...hallazgos.filter((h) => h.gravedad === "error"), ...avisos] }, null, 2));
  else {
    for (const h of hallazgos.filter((x) => x.gravedad === "error")) console.log(`Error [${h.tipo}] ${h.archivo ? `${h.archivo}${h.linea ? `:${h.linea}` : ""}: ` : ""}${h.detalle}`);
    for (const h of avisos) console.log(`Aviso [${h.tipo}] ${h.archivo ? `${h.archivo}${h.linea ? `:${h.linea}` : ""}: ` : ""}${h.detalle}`);
    console.log(errores ? `No pasa: ${errores} hallazgo(s). Cámbialos por lo de tu marca o decláralos en «permitidos» con su motivo.` : (avisos.some((h) => h.tipo === "config") ? "Limpio en lo que se pudo revisar (mira los avisos de config)." : "Limpio: no quedó nada de la original."));
  }
  return errores ? 1 : 0;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
