// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// ficha.mjs: grafemas (emoji de familia, ñ, acento combinante), bordes del límite, reclamos, siglas y gritos, palabras
// clave, nombre de la original, campo sin verificar = s/d y el ejemplo con «Tilde».
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { largoVisible, largoBytes, reclamosEn, gritosEn, emojisEn, revisarPalabrasClave, revisarFicha } from "../skills/lanzamiento/scripts/ficha.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = path.join(RAIZ, "skills", "lanzamiento");
const SCRIPT = path.join(SKILL, "scripts", "ficha.mjs");
const LIMITES = JSON.parse(fs.readFileSync(path.join(SKILL, "assets", "limites.json"), "utf8"));
const MARCA = { propia: { nombre: "Tilde" }, evitar: { nombres: ["Habitrek"] } };

test("el emoji de familia cuenta 1; ñ y acento combinante también", () => {
  assert.equal(largoVisible("👨‍👩‍👧‍👦"), 1);
  assert.equal(largoVisible("año"), 3);
  assert.equal(largoVisible("café"), 4);
  assert.equal(largoBytes("año"), 4);
});

test("justo en el límite pasa y uno más no", async () => {
  const lim = { google_play: { titulo: { limite: 30, unidad: "caracteres", corto: true, fuente: "x", verificado: "2026-12-12" } } };
  const justo = "Tilde " + "a".repeat(24);
  assert.equal((await revisarFicha({ google_play: { titulo: justo } }, { limites: lim, marca: MARCA })).pasa, true);
  const r = await revisarFicha({ google_play: { titulo: justo + "ñ" } }, { limites: lim, marca: MARCA });
  assert.equal(r.pasa, false);
  assert.match(r.errores[0], /31 caracteres de 30/);
});

test("reclamos en español e inglés; siglas de 3 letras pasan y palabras gritadas no", () => {
  assert.deepEqual(reclamosEn("La mejor app, ¡gratis!"), ["la mejor", "gratis"]);
  assert.deepEqual(reclamosEn("Best habit tracker, top rated"), ["best", "top rated"]);
  assert.deepEqual(reclamosEn("La app #1 de hábitos"), ["#1"]);
  assert.deepEqual(reclamosEn("Sale cada mañana y marca tu día"), []);
  assert.deepEqual(gritosEn("Exporta a PDF con IVA y CFDI"), []);
  assert.deepEqual(gritosEn("Hábitos AHORA mismo"), ["AHORA"]);
  assert.deepEqual(gritosEn("TILDE para estudiar", "Tilde"), []);
  assert.equal(emojisEn("Racha 🔥").length, 1);
});

test("reglas de palabras clave", () => {
  const n = { nombre: "Tilde: tus hábitos", subtitulo: "Cuida tu racha" };
  assert.deepEqual(revisarPalabrasClave("rutina,metas,estudio", n), []);
  assert.match(revisarPalabrasClave("rutina, metas", n).join(), /espacios/);
  assert.match(revisarPalabrasClave("meta,metas", n).join(), /repite/);
  assert.match(revisarPalabrasClave("rutina,hábito", n).join(), /nombre o el subtítulo/);
  assert.match(revisarPalabrasClave("rutina,,metas", n).join(), /vacía/);
  assert.match(revisarPalabrasClave("rutina,app", n).join(), /hueca/);
});

test("nombre de la original detectado con el patrón del barrido", async () => {
  const r = await revisarFicha({ google_play: { titulo: "Tilde, como HabiTrek", descripcion_corta: "x", descripcion_completa: "Alternativa a habitrek" } }, { limites: LIMITES, marca: MARCA });
  assert.equal(r.errores.filter((e) => /original/.test(e)).length, 2);
  assert.ok(!r.avisos.some((a) => /comparación simple/.test(a)));
});

test("campo sin verificar = s/d, no error", async () => {
  const lim = { google_play: { titulo: { limite: null, unidad: "caracteres", corto: true, fuente: "x", verificado: null } } };
  const r = await revisarFicha({ google_play: { titulo: "Tilde " + "a".repeat(200) } }, { limites: lim, marca: MARCA });
  assert.equal(r.pasa, true);
  assert.deepEqual(r.sinDato, ["google_play.titulo"]);
});

test("límites con fuente oficial y fecha; el ejemplo con «Tilde» pasa por la línea de comandos", () => {
  for (const t of Object.values(LIMITES).filter((v) => typeof v === "object")) {
    for (const c of Object.values(t)) { assert.match(c.fuente, /^https:\/\/(developer\.apple\.com|support\.google\.com)\//); assert.match(c.verificado, /^\d{4}-\d\d-\d\d$/); }
  }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ficha-"));
  fs.writeFileSync(path.join(d, "marca.json"), JSON.stringify(MARCA));
  const ok = spawnSync(process.execPath, [SCRIPT, "--archivo", path.join(SKILL, "assets", "ficha.ejemplo.json"), "--config", path.join(d, "marca.json"), "--json"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stdout);
  assert.deepEqual(JSON.parse(ok.stdout).avisos, []);
  fs.writeFileSync(path.join(d, "mala.json"), JSON.stringify({ app_store: { nombre: "HABITREK GRATIS 🔥" } }));
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--archivo", path.join(d, "mala.json"), "--config", path.join(d, "marca.json")]).status, 1);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--help"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--tienda", "otra"]).status, 2);
});
