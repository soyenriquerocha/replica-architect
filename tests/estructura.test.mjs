// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// estructura.mjs: las imágenes se fabrican aquí mismo (PNG escritos a mano con node:zlib).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { comparar, leerPng, palabraDe } from "../skills/paridad/scripts/estructura.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "paridad", "scripts", "estructura.mjs");
const temporal = () => fs.mkdtempSync(path.join(os.tmpdir(), "estructura-"));
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

// ---- fabricación de PNG ----
let TABLA;
function crc(buf) {
  TABLA ??= Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  let c = 0xffffffff;
  for (const b of buf) c = TABLA[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function trozo(tipo, cuerpo) {
  const l = Buffer.alloc(4); l.writeUInt32BE(cuerpo.length);
  const tc = Buffer.concat([Buffer.from(tipo, "latin1"), cuerpo]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(tc));
  return Buffer.concat([l, tc, c]);
}
// filas: array de Buffers ya empacados (sin byte de filtro)
function png({ ancho, alto, bits = 8, color = 2, filas, paleta, entrelazado = 0 }) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0); ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = bits; ihdr[9] = color; ihdr[12] = entrelazado;
  const crudo = Buffer.concat(filas.map((f, i) => Buffer.concat([Buffer.from([i % 2 ? 2 : 0]), i % 2 ? arriba(f, filas[i - 1]) : f])));
  const partes = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", ihdr)];
  if (paleta) partes.push(trozo("PLTE", Buffer.from(paleta.flat())));
  partes.push(trozo("IDAT", zlib.deflateSync(crudo)), trozo("IEND", Buffer.alloc(0)));
  return Buffer.concat(partes);
}
// filtro 2 (resta la fila de arriba) en filas impares, para probar que el decodificador deshace filtros
function arriba(f, prev) { return Buffer.from(f.map((v, i) => (v - prev[i]) & 255)); }

// Pantalla: fondo + rectángulos [x, y, w, h] pintados con un color.
function pantalla(ancho, alto, cajas, { fondo = [255, 255, 255], tinta = [40, 40, 60], corrimiento = 0 } = {}) {
  const filas = [];
  for (let y = 0; y < alto; y++) {
    const f = Buffer.alloc(ancho * 3);
    for (let x = 0; x < ancho; x++) {
      const dentro = cajas.some(([cx, cy, w, h]) => x >= cx + corrimiento && x < cx + corrimiento + w && y >= cy && y < cy + h);
      const c = dentro ? tinta : fondo;
      f[x * 3] = c[0]; f[x * 3 + 1] = c[1]; f[x * 3 + 2] = c[2];
    }
    filas.push(f);
  }
  return png({ ancho, alto, filas });
}
// Disposición tipo lista de hábitos: encabezado, 6 tarjetas y barra inferior.
const LISTA = [[40, 40, 560, 80], ...Array.from({ length: 6 }, (_, i) => [40, 180 + i * 150, 560, 100]), [40, 1140, 560, 60]];
const DISTINTA = [[400, 700, 200, 200], [400, 1000, 200, 160]];
const ARRIBA = [[40, 40, 200, 200], [40, 300, 200, 200]];

test("iguales = 100 con alerta de calco", () => {
  const a = leerPng(pantalla(640, 1240, LISTA));
  const r = comparar(a, a);
  assert.equal(r.parecido, 100);
  assert.equal(r.calco, true);
  assert.match(r.avisos.join(" "), /demasiado igual/);
});

test("misma disposición con otros colores: alta y sin alerta", () => {
  const a = leerPng(pantalla(640, 1240, LISTA));
  const b = leerPng(pantalla(640, 1240, LISTA, { fondo: [250, 244, 230], tinta: [217, 72, 15] }));
  const r = comparar(a, b);
  assert.ok(r.parecido >= 95, String(r.parecido));
  assert.equal(r.calco, false);
});

test("corrida de 8 px sigue alta", () => {
  const a = leerPng(pantalla(640, 1240, LISTA));
  const b = leerPng(pantalla(640, 1240, LISTA, { corrimiento: 16, tinta: [200, 30, 30] })); // 16 px a 640 = 8 px a 320
  assert.ok(comparar(a, b).parecido >= 90);
});

test("media pantalla vacía baja a cerca de dos tercios; otra disposición sale baja", () => {
  const a = leerPng(pantalla(640, 1240, LISTA));
  const mitad = leerPng(pantalla(640, 1240, LISTA.filter(([, y]) => y < 600)));
  const r = comparar(a, mitad);
  assert.ok(r.parecido > 55 && r.parecido < 75, String(r.parecido));
  assert.match(r.peores[0].donde, /^entre \d+ % y \d+ % del alto$/);
  const d = comparar(leerPng(pantalla(640, 1240, ARRIBA)), leerPng(pantalla(640, 1240, DISTINTA)));
  assert.ok(d.parecido < 55, String(d.parecido));
  assert.equal(d.palabra, "estructura distinta");
  assert.equal(palabraDe(80), "misma estructura");
  assert.equal(palabraDe(55), "estructura parecida");
});

test("altos distintos avisan", () => {
  const r = comparar(leerPng(pantalla(640, 1240, LISTA)), leerPng(pantalla(640, 900, LISTA)));
  assert.match(r.avisos.join(" "), /altos difieren/);
});

test("entrelazado = salida 2 con el mensaje", () => {
  const d = temporal();
  const ok = path.join(d, "a.png");
  fs.writeFileSync(ok, pantalla(64, 64, [[8, 8, 40, 20]]));
  const malo = path.join(d, "b.png");
  fs.writeFileSync(malo, png({ ancho: 2, alto: 1, filas: [Buffer.alloc(6)], entrelazado: 1 }));
  const r = correr(["--original", ok, "--clon", malo]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /sin entrelazado/);
});

test("paleta, gris de 2 bits, gris de 16 bits y gris con alfa se decodifican", () => {
  const pal = leerPng(png({ ancho: 2, alto: 2, bits: 8, color: 3, paleta: [[255, 0, 0], [0, 0, 255]], filas: [Buffer.from([0, 1]), Buffer.from([1, 0])] }));
  assert.deepEqual([...pal.rgb.slice(0, 6)], [255, 0, 0, 0, 0, 255]);
  const g2 = leerPng(png({ ancho: 4, alto: 1, bits: 2, color: 0, filas: [Buffer.from([0b00011011])] }));
  assert.deepEqual([...g2.rgb].filter((_, i) => i % 3 === 0), [0, 85, 170, 255]);
  const g16 = leerPng(png({ ancho: 2, alto: 1, bits: 16, color: 0, filas: [Buffer.from([0x80, 0x00, 0xff, 0xff])] }));
  assert.deepEqual([g16.rgb[0], g16.rgb[3]], [128, 255]);
  const ga = leerPng(png({ ancho: 1, alto: 1, bits: 8, color: 4, filas: [Buffer.from([0, 0])] }));
  assert.equal(ga.rgb[0], 255); // transparente sobre blanco
});

test("--mapa escribe un PNG válido y --guardar deja el JSON; --help 0, faltan args 2", () => {
  const d = temporal();
  const a = path.join(d, "P-02-orig.png");
  const b = path.join(d, "P-02-movil.png");
  fs.writeFileSync(a, pantalla(320, 400, LISTA.map(([x, y, w, h]) => [x / 2, y / 3, w / 2, h / 3])));
  fs.writeFileSync(b, pantalla(320, 400, DISTINTA.map(([x, y, w, h]) => [x / 2, y / 3, w / 2, h / 3])));
  const mapa = path.join(d, "mapa.png");
  const r = correr(["--original", a, "--clon", b, "--mapa", mapa, "--guardar", path.join(d, "est"), "--json", "--minimo", "99"]);
  assert.equal(r.status, 1);
  const m = leerPng(fs.readFileSync(mapa));
  assert.equal(m.ancho, 320);
  const guardado = JSON.parse(fs.readFileSync(path.join(d, "est", "P-02-movil.json"), "utf8"));
  assert.equal(guardado.parecido, JSON.parse(r.stdout).parecido);
  assert.equal(correr(["--help"]).status, 0);
  assert.equal(correr(["--original", a]).status, 2);
});
