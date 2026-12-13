#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// estructura.mjs: compara DÓNDE hay «algo» en dos capturas (la original y la tuya). No compara colores, letras ni
// textos: tu marca los cambia a propósito. Decodifica PNG con node:zlib, sin dependencias y sin red.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

// Fecha y hora LOCALES de la compu, no UTC: con toISOString(), en México después de las 18:00 (21:00 en Argentina)
// ya sale la fecha de mañana. Mismo par de funciones en cada script que fecha algo, para que cada skill viaje sola.
const dosCifras = (n) => String(n).padStart(2, "0");
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
export const horaLocal = (d = new Date()) => `${dosCifras(d.getHours())}:${dosCifras(d.getMinutes())}`;

const AYUDA = `estructura.mjs: qué tan parecida es la disposición de dos capturas PNG.

Uso:
  node estructura.mjs --original <png> --clon <png> [--ancho 320] [--mapa <png>] [--guardar <dir>]
                      [--minimo <n>] [--json]

Reduce las dos capturas al mismo ancho, busca dónde hay «tinta» (lo que se separa del fondo), arma una rejilla de
celdas y mide cuántas celdas ocupadas de un lado tienen una ocupada cerca del otro (con 1 celda de tolerancia).
Da un número de 0 a 100, las 3 franjas horizontales más distintas y una alerta si las dos se parecen DEMASIADO
(misma disposición y casi los mismos colores: revisa con la skill marca-propia).

Opciones:
  --original <png>   captura de la app original (solo vive en tu compu)
  --clon <png>       captura de tu réplica, mismo tamaño de pantalla
  --ancho <px>       ancho al que se reducen las dos (por defecto 320)
  --mapa <png>       dibuja en rojo las celdas que no coinciden
  --guardar <dir>    guarda el resultado como <dir>/<nombre-de-la-captura>.json
  --minimo <n>       sale con 1 si el parecido queda debajo de n
  --json             salida en JSON
  --help             esta ayuda

Salida: 0 bien · 1 no pasa (--minimo) · 2 error de uso o PNG que no se puede leer.`;

// 320 px: el ancho de pantalla más angosto que se usa. A ese tamaño las letras se vuelven manchas y tu texto propio
// no resta puntos; los bloques siguen en su lugar.
export const ANCHO = 320;
// 40 megapíxeles por imagen: una captura de pantalla completa rara vez pasa de 15; más es otra cosa y se come la memoria.
export const MAX_PIXELES = 40_000_000;
// «Tinta»: un píxel que se aleja del fondo más de 12 (de 255, cerca de 5 % del rango). Deja pasar el ruido del
// suavizado y todavía ve una tarjeta gris claro sobre blanco.
export const UMBRAL_TINTA = 12;
// Celdas de 16 px (20 columnas a 320): del tamaño de un botón chico o un renglón de texto.
export const CELDA = 16;
// Una celda está ocupada si 10 % o más de sus píxeles son tinta: una línea divisoria de 1 px (6 %) no ocupa; un
// renglón de texto sí.
export const OCUPADA = 0.1;
// Tolerancia de 1 celda: perdona corrimientos de unos cuantos píxeles (otra letra, otro margen).
export const TOLERANCIA = 1;
// Franjas de 5 filas de celdas (80 px a 320 de ancho): más o menos un bloque de interfaz.
export const FILAS_POR_FRANJA = 5;
// Si los altos difieren más de 15 %, la comparación recorta mucho: se avisa.
export const DIFERENCIA_ALTO = 0.15;
// Palabras: 80 o más «misma estructura»; 55 a 79 «estructura parecida»; menos, «estructura distinta».
export const CORTE_MISMA = 80;
export const CORTE_PARECIDA = 55;
// Alerta de calco: parecido de 95 o más y menos de 10 de diferencia media por canal en las celdas ocupadas. Con tu
// propia paleta la diferencia casi siempre pasa de 10; debajo, son los colores de la original.
export const CALCO_PARECIDO = 95;
export const CALCO_COLOR = 10;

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

export class ErrorPng extends Error {}

// ---------- PNG: lectura ----------
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

export function leerPng(buf) {
  const firma = [137, 80, 78, 71, 13, 10, 26, 10];
  if (buf.length < 8 || firma.some((b, i) => buf[i] !== b)) throw new ErrorPng("no es un PNG");
  let pos = 8;
  let ihdr = null;
  let paleta = null;
  let trns = null;
  const datos = [];
  while (pos + 8 <= buf.length) {
    const largo = buf.readUInt32BE(pos);
    const tipo = buf.toString("latin1", pos + 4, pos + 8);
    const cuerpo = buf.subarray(pos + 8, pos + 8 + largo);
    pos += 12 + largo;
    if (tipo === "IHDR") ihdr = { ancho: cuerpo.readUInt32BE(0), alto: cuerpo.readUInt32BE(4), bits: cuerpo[8], color: cuerpo[9], entrelazado: cuerpo[12] };
    else if (tipo === "PLTE") paleta = cuerpo;
    else if (tipo === "tRNS") trns = cuerpo;
    else if (tipo === "IDAT") datos.push(cuerpo);
    else if (tipo === "IEND") break;
  }
  if (!ihdr) throw new ErrorPng("PNG sin cabecera IHDR");
  const { ancho, alto, bits, color, entrelazado } = ihdr;
  if (entrelazado) throw new ErrorPng("PNG entrelazado: vuelve a guardar la captura sin entrelazado");
  if (ancho * alto > MAX_PIXELES) throw new ErrorPng(`la imagen tiene ${(ancho * alto / 1e6).toFixed(1)} megapíxeles; el tope es ${MAX_PIXELES / 1e6}`);
  // Canales por tipo de color, indexado por el número de tipo (gris, -, color, paleta, gris+alfa, -, color+alfa).
  const canales = [1, 0, 3, 1, 2, 0, 4][color] || 0;
  if (!canales) throw new ErrorPng(`tipo de color ${color} desconocido`);
  // La profundidad es una potencia de dos entre 1 y 16 bits por muestra.
  if (!(bits >= 1 && bits <= 16 && (bits & (bits - 1)) === 0)) throw new ErrorPng(`profundidad ${bits} desconocida`);
  if (color === 3 && !paleta) throw new ErrorPng("PNG de paleta sin PLTE");
  let crudo;
  try { crudo = zlib.inflateSync(Buffer.concat(datos)); } catch { throw new ErrorPng("los datos del PNG están dañados"); }
  const bitsPixel = bits * canales;
  const bpp = Math.max(1, bitsPixel >> 3);
  const porFila = Math.ceil((ancho * bitsPixel) / 8);
  if (crudo.length < alto * (porFila + 1)) throw new ErrorPng("el PNG viene incompleto");
  const filas = Buffer.alloc(alto * porFila);
  for (let y = 0; y < alto; y++) {
    const filtro = crudo[y * (porFila + 1)];
    const ent = y * (porFila + 1) + 1;
    const sal = y * porFila;
    for (let x = 0; x < porFila; x++) {
      const v = crudo[ent + x];
      const a = x >= bpp ? filas[sal + x - bpp] : 0;
      const b = y > 0 ? filas[sal - porFila + x] : 0;
      const c = x >= bpp && y > 0 ? filas[sal - porFila + x - bpp] : 0;
      let r;
      if (filtro === 0) r = v;
      else if (filtro === 1) r = v + a;
      else if (filtro === 2) r = v + b;
      else if (filtro === 3) r = v + ((a + b) >> 1);
      else if (filtro === 4) r = v + paeth(a, b, c);
      else throw new ErrorPng(`filtro ${filtro} desconocido`);
      filas[sal + x] = r & 255;
    }
  }
  // Muestra n-ésima de la fila (en la escala de bits original) → 0..255.
  const maximo = (1 << bits) - 1;
  const muestra = (fila, n) => {
    const base = fila * porFila;
    if (bits === 8) return filas[base + n];
    if (bits === 16) return filas[base + n * 2]; // el byte alto basta para luminancia
    const bit = n * bits;
    const byte = filas[base + (bit >> 3)];
    return (byte >> (8 - bits - (bit & 7))) & maximo;
  };
  const rgb = new Uint8Array(ancho * alto * 3);
  const escala = bits < 8 ? 255 / maximo : 1;
  const leer16 = (fila, n) => filas.readUInt16BE(fila * porFila + n * 2);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      let r, g, b, alfa = 255;
      if (color === 3) {
        const idx = muestra(y, x);
        r = paleta[idx * 3]; g = paleta[idx * 3 + 1]; b = paleta[idx * 3 + 2];
        if (trns && idx < trns.length) alfa = trns[idx];
      } else if (color === 0 || color === 4) {
        const v = muestra(y, x * canales);
        r = g = b = Math.round(v * escala);
        if (color === 4) alfa = muestra(y, x * canales + 1);
        else if (trns && trns.length >= 2) {
          const t = trns.readUInt16BE(0);
          const crudoV = bits === 16 ? leer16(y, x) : v;
          if (crudoV === t) alfa = 0;
        }
      } else {
        r = muestra(y, x * canales); g = muestra(y, x * canales + 1); b = muestra(y, x * canales + 2);
        if (color === 6) alfa = muestra(y, x * canales + 3);
        else if (trns && trns.length >= 6) {
          const c16 = bits === 16 ? [leer16(y, x * 3), leer16(y, x * 3 + 1), leer16(y, x * 3 + 2)] : [r, g, b];
          if (c16[0] === trns.readUInt16BE(0) && c16[1] === trns.readUInt16BE(2) && c16[2] === trns.readUInt16BE(4)) alfa = 0;
        }
      }
      // Transparencia sobre blanco: así una captura con fondo transparente se lee como una pantalla clara.
      const k = alfa / 255;
      const i = (y * ancho + x) * 3;
      rgb[i] = Math.round(r * k + 255 * (1 - k));
      rgb[i + 1] = Math.round(g * k + 255 * (1 - k));
      rgb[i + 2] = Math.round(b * k + 255 * (1 - k));
    }
  }
  return { ancho, alto, rgb };
}

// ---------- PNG: escritura (para --mapa) ----------
const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA_CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function trozo(tipo, cuerpo) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(cuerpo.length);
  const tc = Buffer.concat([Buffer.from(tipo, "latin1"), cuerpo]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tc));
  return Buffer.concat([largo, tc, crc]);
}
export function escribirPngRgb(ancho, alto, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const crudo = Buffer.alloc(alto * (ancho * 3 + 1));
  for (let y = 0; y < alto; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * ancho * 3, ancho * 3).copy(crudo, y * (ancho * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", ihdr), trozo("IDAT", zlib.deflateSync(crudo)), trozo("IEND", Buffer.alloc(0))]);
}

// ---------- Medición ----------
// Reduce por promedio de áreas: cada píxel de origen suma en la celda de destino que le toca.
export function reducir(img, anchoDestino) {
  const factor = anchoDestino / img.ancho;
  const altoDestino = Math.max(1, Math.round(img.alto * factor));
  const suma = new Float64Array(anchoDestino * altoDestino * 3);
  const cuenta = new Uint32Array(anchoDestino * altoDestino);
  for (let y = 0; y < img.alto; y++) {
    const yd = Math.min(altoDestino - 1, Math.floor(y * factor));
    for (let x = 0; x < img.ancho; x++) {
      const xd = Math.min(anchoDestino - 1, Math.floor(x * factor));
      const d = yd * anchoDestino + xd;
      const o = (y * img.ancho + x) * 3;
      suma[d * 3] += img.rgb[o]; suma[d * 3 + 1] += img.rgb[o + 1]; suma[d * 3 + 2] += img.rgb[o + 2];
      cuenta[d]++;
    }
  }
  const rgb = new Uint8Array(anchoDestino * altoDestino * 3);
  for (let d = 0; d < cuenta.length; d++) {
    const n = cuenta[d] || 1;
    for (let k = 0; k < 3; k++) rgb[d * 3 + k] = Math.round(suma[d * 3 + k] / n);
  }
  return { ancho: anchoDestino, alto: altoDestino, rgb };
}

// Luminancia con los coeficientes de Rec. 709 (los de las pantallas actuales): el verde pesa más porque el ojo lo
// ve más brillante.
const luz = (rgb, i) => 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2];

function fondoDe(img, alto) {
  // Mediana del marco exterior de 2 px: el fondo es lo que rodea a la pantalla.
  const valores = [];
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < img.ancho; x++) {
      if (y < 2 || y >= alto - 2 || x < 2 || x >= img.ancho - 2) valores.push(luz(img.rgb, y * img.ancho + x));
    }
  }
  valores.sort((a, b) => a - b);
  return valores[Math.floor(valores.length / 2)] ?? 255;
}

function rejilla(img, alto) {
  const fondo = fondoDe(img, alto);
  const cols = Math.ceil(img.ancho / CELDA);
  const filas = Math.ceil(alto / CELDA);
  const ocupada = new Uint8Array(cols * filas);
  const color = new Float64Array(cols * filas * 3);
  for (let fy = 0; fy < filas; fy++) {
    for (let fx = 0; fx < cols; fx++) {
      let tinta = 0, total = 0;
      const acum = [0, 0, 0];
      for (let y = fy * CELDA; y < Math.min(alto, (fy + 1) * CELDA); y++) {
        for (let x = fx * CELDA; x < Math.min(img.ancho, (fx + 1) * CELDA); x++) {
          const i = y * img.ancho + x;
          total++;
          if (Math.abs(luz(img.rgb, i) - fondo) > UMBRAL_TINTA) {
            tinta++;
            for (let k = 0; k < 3; k++) acum[k] += img.rgb[i * 3 + k];
          }
        }
      }
      const c = fy * cols + fx;
      if (total && tinta / total >= OCUPADA) {
        ocupada[c] = 1;
        for (let k = 0; k < 3; k++) color[c * 3 + k] = acum[k] / tinta;
      }
    }
  }
  return { cols, filas, ocupada, color };
}

function tieneVecina(r, fx, fy) {
  for (let dy = -TOLERANCIA; dy <= TOLERANCIA; dy++) {
    for (let dx = -TOLERANCIA; dx <= TOLERANCIA; dx++) {
      const x = fx + dx, y = fy + dy;
      if (x >= 0 && y >= 0 && x < r.cols && y < r.filas && r.ocupada[y * r.cols + x]) return true;
    }
  }
  return false;
}

export function palabraDe(parecido) {
  if (parecido >= CORTE_MISMA) return "misma estructura";
  if (parecido >= CORTE_PARECIDA) return "estructura parecida";
  return "estructura distinta";
}

export function comparar(imgA, imgB, { ancho = ANCHO } = {}) {
  const avisos = [];
  const a = reducir(imgA, ancho);
  const b = reducir(imgB, ancho);
  const mayor = Math.max(a.alto, b.alto);
  if ((mayor - Math.min(a.alto, b.alto)) / mayor > DIFERENCIA_ALTO) {
    avisos.push(`los altos difieren más de ${DIFERENCIA_ALTO * 100} % (${a.alto} y ${b.alto} px a ${ancho} de ancho): se comparó solo lo que tienen en común`);
  }
  const alto = Math.min(a.alto, b.alto);
  const ra = rejilla(a, alto);
  const rb = rejilla(b, alto);
  const noCoincide = new Uint8Array(ra.cols * ra.filas);
  let ocupA = 0, ocupB = 0, okA = 0, okB = 0, difColor = 0, celdasColor = 0;
  const franjas = [];
  for (let f0 = 0; f0 < ra.filas; f0 += FILAS_POR_FRANJA) franjas.push({ desde: f0, ocup: 0, ok: 0 });
  for (let fy = 0; fy < ra.filas; fy++) {
    for (let fx = 0; fx < ra.cols; fx++) {
      const c = fy * ra.cols + fx;
      const franja = franjas[Math.floor(fy / FILAS_POR_FRANJA)];
      if (ra.ocupada[c]) {
        ocupA++; franja.ocup++;
        if (tieneVecina(rb, fx, fy)) { okA++; franja.ok++; } else noCoincide[c] = 1;
      }
      if (rb.ocupada[c]) {
        ocupB++; franja.ocup++;
        if (tieneVecina(ra, fx, fy)) { okB++; franja.ok++; } else noCoincide[c] = 1;
      }
      if (ra.ocupada[c] && rb.ocupada[c]) {
        celdasColor++;
        for (let k = 0; k < 3; k++) difColor += Math.abs(ra.color[c * 3 + k] - rb.color[c * 3 + k]) / 3;
      }
    }
  }
  let parecido;
  if (ocupA + ocupB === 0) { parecido = 100; avisos.push("ninguna de las dos capturas tiene contenido que se distinga del fondo"); }
  else parecido = Math.round(((okA + okB) / (ocupA + ocupB)) * 1000) / 10;
  const colorMedio = celdasColor ? Math.round((difColor / celdasColor) * 10) / 10 : null;
  const calco = parecido >= CALCO_PARECIDO && colorMedio != null && colorMedio < CALCO_COLOR;
  if (calco) avisos.push("demasiado igual: misma disposición y casi los mismos colores. Revisa colores y arte con la skill marca-propia");
  const peores = franjas
    .filter((f) => f.ocup > 0)
    .map((f) => ({
      parecido: Math.round((f.ok / f.ocup) * 1000) / 10,
      desde: Math.round(((f.desde * CELDA) / alto) * 100),
      hasta: Math.min(100, Math.round((((f.desde + FILAS_POR_FRANJA) * CELDA) / alto) * 100)),
    }))
    .sort((x, y) => x.parecido - y.parecido || x.desde - y.desde)
    .slice(0, 3)
    .map((f) => ({ ...f, donde: `entre ${f.desde} % y ${f.hasta} % del alto` }));
  return { parecido, palabra: palabraDe(parecido), calco, diferenciaColor: colorMedio, celdas: { original: ocupA, clon: ocupB }, peores, avisos, mapa: { img: a, alto, cols: ra.cols, filas: ra.filas, noCoincide } };
}

export function dibujarMapa({ img, alto, cols, noCoincide }) {
  const rgb = new Uint8Array(img.ancho * alto * 3);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < img.ancho; x++) {
      const i = y * img.ancho + x;
      const g = Math.round(luz(img.rgb, i) * 0.6 + 255 * 0.4); // la original, aclarada, de fondo
      const malo = noCoincide[Math.floor(y / CELDA) * cols + Math.floor(x / CELDA)];
      rgb[i * 3] = malo ? 230 : g;
      rgb[i * 3 + 1] = malo ? Math.round(g * 0.35) : g;
      rgb[i * 3 + 2] = malo ? Math.round(g * 0.35) : g;
    }
  }
  return escribirPngRgb(img.ancho, alto, rgb);
}

function parsearArgs(argv) {
  const conValor = new Set(["--original", "--clon", "--ancho", "--mapa", "--guardar", "--minimo"]);
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json" || a === "--help") o[a.slice(2)] = true;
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
  if (!o.original || !o.clon) { console.error("Error: necesito --original y --clon (mira --help)"); return 2; }
  const ancho = o.ancho ? Number(o.ancho) : ANCHO;
  if (!Number.isInteger(ancho) || ancho < CELDA * 2) { console.error(`Error: --ancho debe ser un entero de ${CELDA * 2} o más`); return 2; }
  let imgA, imgB;
  for (const [nombre, ruta] of [["original", o.original], ["clon", o.clon]]) {
    if (!fs.existsSync(ruta)) { console.error(`Error: no encuentro ${ruta}`); return 2; }
    try {
      const img = leerPng(fs.readFileSync(ruta));
      if (nombre === "original") imgA = img; else imgB = img;
    } catch (e) {
      if (e instanceof ErrorPng) { console.error(`Error en ${ruta}: ${e.message}`); return 2; }
      throw e;
    }
  }
  const r = comparar(imgA, imgB, { ancho });
  const { mapa, ...resultado } = r;
  const salida = { original: o.original, clon: o.clon, ancho, ...resultado };
  if (o.mapa) { fs.mkdirSync(path.dirname(path.resolve(o.mapa)), { recursive: true }); fs.writeFileSync(o.mapa, dibujarMapa(mapa)); }
  if (o.guardar) {
    fs.mkdirSync(o.guardar, { recursive: true });
    const nombre = path.basename(o.clon).replace(/\.png$/i, "");
    fs.writeFileSync(path.join(o.guardar, `${nombre}.json`), JSON.stringify({ ...salida, fecha: hoyLocal() }, null, 2) + "\n");
  }
  const noPasa = o.minimo !== undefined && r.parecido < Number(o.minimo);
  if (o.json) console.log(JSON.stringify({ ...salida, pasa: !noPasa }, null, 2));
  else {
    console.log(`Parecido de estructura: ${r.parecido} de 100 (${r.palabra})`);
    if (r.peores.length) console.log("Franjas más distintas: " + r.peores.map((f) => `${f.donde} (${f.parecido})`).join(" · "));
    for (const a of r.avisos) console.log(`Aviso: ${a}`);
    if (noPasa) console.log(`No pasa: queda debajo del mínimo ${o.minimo}`);
  }
  return noPasa ? 1 : 0;
}

const esPrincipal = (() => {
  try { return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (esPrincipal) process.exitCode = principal(process.argv.slice(2));
