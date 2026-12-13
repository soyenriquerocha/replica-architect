// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// nombres.mjs: letras cambiadas, vocal cambiada, equivalencias de sonido, contiene al original, nombre lejano y
// bordes 0.4 / 0.6.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { claveSonido, evaluar, veredictoPor, parecido } from "../skills/marca-propia/scripts/nombres.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "marca-propia", "scripts", "nombres.mjs");
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

test("letras cambiadas de lugar y vocal cambiada quedan descartadas", () => {
  assert.equal(evaluar("Habitrek", "Habirtek").veredicto, "descartado");
  assert.equal(evaluar("Habitrek", "Hobitrek").veredicto, "descartado");
});

test("equivalencias de sonido: b/v, z/s, k/qu, h muda, ll/y", () => {
  assert.equal(claveSonido("Vaca"), claveSonido("baka"));
  assert.equal(claveSonido("zeta"), claveSonido("seta"));
  assert.equal(claveSonido("quilo"), claveSonido("kilo"));
  assert.equal(claveSonido("hola"), claveSonido("ola"));
  assert.equal(claveSonido("llave"), claveSonido("yabe"));
  assert.equal(claveSonido("gente"), claveSonido("jente"));
  assert.equal(claveSonido("chato"), "chato");
  const r = evaluar("Kiboro", "Quivoro");
  assert.equal(r.sonido, 1);
  assert.equal(r.veredicto, "descartado");
});

test("contiene al original = descartado; nombre lejano = despejado", () => {
  assert.equal(evaluar("Habitrek", "MiHabitrekPro").veredicto, "descartado");
  const t = evaluar("Habitrek", "Tilde");
  assert.equal(t.veredicto, "despejado");
  assert.equal(evaluar("Habitrek", "Pañuelo").dominio, "panuelo");
});

test("comparte arranque o remate = dudoso aunque el parecido sea bajo", () => {
  const r = evaluar("Habitrek", "Habilidosamente");
  assert.equal(r.comparte, true);
  assert.equal(r.veredicto, "dudoso");
});

test("bordes 0.4 y 0.6", () => {
  assert.equal(veredictoPor({ maximo: 0.6, contiene: false, comparte: false }), "descartado");
  assert.equal(veredictoPor({ maximo: 0.599, contiene: false, comparte: false }), "dudoso");
  assert.equal(veredictoPor({ maximo: 0.4, contiene: false, comparte: false }), "dudoso");
  assert.equal(veredictoPor({ maximo: 0.399, contiene: false, comparte: false }), "despejado");
  assert.equal(parecido("abcde", "abxde"), 0.8);
});

test("avisos de largo y consonantes; CLI con salida 0, 1 y 2", () => {
  assert.ok(evaluar("Habitrek", "Ox").avisos.some((a) => /letras/.test(a)));
  assert.ok(evaluar("Habitrek", "Rankstu").avisos.some((a) => /consonantes/.test(a)));
  assert.ok(!evaluar("Habitrek", "Ombligo").avisos.some((a) => /consonantes/.test(a)));
  const ok = correr(["--original", "Habitrek", "--candidatos", "Tilde,Habitrex,Tildé", "--json"]);
  assert.equal(ok.status, 0);
  const j = JSON.parse(ok.stdout);
  assert.deepEqual(j.resultados.map((r) => r.veredicto), ["despejado", "descartado", "despejado"]);
  assert.equal(j.entreSi.length, 1);
  assert.equal(correr(["--original", "Habitrek", "--candidatos", "Habitrex"]).status, 1);
  assert.equal(correr(["--candidatos", "a"]).status, 2);
  assert.equal(correr(["--help"]).status, 0);
});
