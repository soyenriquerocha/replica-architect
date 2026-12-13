// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// paridad.mjs: cuenta a mano, exclusiones, «completa» sin prueba, veredictos en los bordes, fallos que bloquean,
// matriz vacía, BOM y CRLF.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { calcular, decidirVeredicto, leerCsv, mediana } from "../skills/paridad/scripts/paridad.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "paridad", "scripts", "paridad.mjs");
const CAB = "id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota";
const correr = (args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};
function expediente(filas, extra = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "paridad-"));
  fs.writeFileSync(path.join(d, "funciones.csv"), [CAB, ...filas].join("\n") + "\n");
  for (const [rel, texto] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true });
    fs.writeFileSync(path.join(d, rel), texto);
  }
  return d;
}
const CAB_PLAN = "id,recorrido,tipo,caso,pasos,esperado,automatizada,resultado,fecha";
const plan = (...casos) => [CAB_PLAN, ...casos.map(([id, res]) => `${id},${id.split(".")[0]},feliz,caso,pasos,esperado,si,${res},2026-12-12`)].join("\n") + "\n";
const fila = (id, zona, nivel, enClon, prueba = "", enOriginal = "si", origen = "original") =>
  `${id},Función ${id},${zona},${nivel},${enOriginal},${enClon},P-01,${prueba},FU-01,${origen},`;

test("fixture chico calculado a mano", () => {
  // vital completa (5×1) + esperada funciona (3×0.7=2.1) + comoda maqueta (2×0.3=0.6) + detalle falta (0)
  // = 7.7 de 11 = 70 %
  const filas = leerCsv([CAB, fila("F-001", "habitos", "vital", "completa", "R-01.feliz"), fila("F-002", "habitos", "esperada", "funciona"), fila("F-003", "racha", "comoda", "maqueta"), fila("F-004", "racha", "detalle", "falta")].join("\n"));
  const r = calcular(filas);
  assert.equal(r.paridad, 70);
  assert.deepEqual(r.zonas.map((z) => z.zona), ["racha", "habitos"]);
  assert.equal(r.zonas[0].paridad, 20); // 0.6 / 3
  assert.deepEqual(r.faltantes.map((f) => f.id), ["F-002", "F-003", "F-004"]);
  assert.equal(r.veredicto, "para-probar-con-gente");
});

test("filas fuera y mejoras propias no cuentan; las mejoras se reportan aparte", () => {
  const filas = leerCsv([CAB, fila("F-001", "a", "vital", "completa", "R-01.feliz"), fila("F-002", "a", "fuera", "falta"), fila("F-003", "a", "esperada", "completa", "R-02.feliz", "no", "oportunidad"), fila("F-004", "a", "comoda", "falta", "", "no", "propia")].join("\n"));
  const r = calcular(filas);
  assert.equal(r.paridad, 100);
  assert.deepEqual(r.mejoras, { hechas: 1, total: 2 });
});

test("«completa» sin prueba baja a «funciona» con aviso", () => {
  const r = calcular(leerCsv([CAB, fila("F-001", "a", "vital", "completa")].join("\n")));
  assert.equal(r.paridad, 70);
  assert.match(r.avisos[0], /F-001.*sin prueba/);
  assert.equal(r.veredicto, "para-probar-con-gente");
});

test("veredictos en los bordes 69.9/70 y 84.9/85", () => {
  const base = { vitales: ["completa"], fallos: { bloquea: 0, grave: 0 }, estructura: null, mejorasVentaja: 0 };
  assert.equal(decidirVeredicto({ ...base, paridad: 69.9 }).veredicto, "en-obra");
  assert.equal(decidirVeredicto({ ...base, paridad: 70 }).veredicto, "para-probar-con-gente");
  assert.equal(decidirVeredicto({ ...base, paridad: 84.9 }).veredicto, "para-probar-con-gente");
  assert.equal(decidirVeredicto({ ...base, paridad: 85 }).veredicto, "para-lanzar");
  assert.equal(decidirVeredicto({ ...base, paridad: 90, vitales: ["funciona"] }).veredicto, "para-probar-con-gente");
  assert.equal(decidirVeredicto({ ...base, paridad: 90, estructura: 54 }).veredicto, "para-probar-con-gente");
  assert.equal(decidirVeredicto({ ...base, paridad: 90, fallos: { grave: 1 } }).veredicto, "para-probar-con-gente");
  const v = decidirVeredicto({ ...base, paridad: 90, mejorasVentaja: 2 });
  assert.deepEqual(v, { veredicto: "para-lanzar", conVentaja: true });
});

test("un fallo «bloquea» abierto fuerza en-obra; uno arreglado no", () => {
  const cabF = "id,gravedad,recorrido,caso,pasos,esperado,visto,estado,prueba,fecha";
  const d = expediente([fila("F-001", "a", "vital", "completa", "R-01.feliz")], { "pruebas/fallos.csv": `${cabF}\nX-001,bloquea,R-01,R-01.feliz,a,b,c,abierto,,2026-12-12\n`, "pruebas/plan.csv": plan(["R-01.feliz", "pasa"]) });
  const r = correr(["--expediente", d, "--json"]);
  assert.equal(r.codigo, 0);
  assert.equal(JSON.parse(r.stdout).veredicto, "en-obra");
  assert.equal(correr(["--expediente", d, "--exige", "para-probar-con-gente"]).codigo, 1);
  fs.writeFileSync(path.join(d, "pruebas/fallos.csv"), `${cabF}\nX-001,bloquea,R-01,R-01.feliz,a,b,c,arreglado,R-01.t01,2026-12-12\n`);
  assert.equal(JSON.parse(correr(["--expediente", d, "--json"]).stdout).veredicto, "para-lanzar");
});

test("matriz vacía da error claro; flags raras salen con 2; --help con 0", () => {
  const d = expediente([]);
  const r = correr(["--expediente", d]);
  assert.equal(r.codigo, 2);
  assert.match(r.stderr, /vacía/);
  assert.equal(correr(["--nada"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});

test("cabecera con BOM y CRLF; --minimo, --anotar, --md y --estructura", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "paridad-"));
  fs.writeFileSync(path.join(d, "funciones.csv"), "﻿" + [CAB, fila("F-001", "a", "vital", "funciona"), '"F-002","Lista, con coma",a,esperada,si,completa,P-01,R-01.feliz,FU-01,original,'].join("\r\n") + "\r\n");
  fs.mkdirSync(path.join(d, "est"));
  fs.mkdirSync(path.join(d, "pruebas"));
  fs.writeFileSync(path.join(d, "pruebas", "plan.csv"), plan(["R-01.feliz", "pasa"]));
  fs.writeFileSync(path.join(d, "est", "P-01.json"), JSON.stringify({ parecido: 60 }));
  fs.writeFileSync(path.join(d, "est", "P-02.json"), JSON.stringify({ parecido: 90 }));
  fs.writeFileSync(path.join(d, "est", "P-03.json"), JSON.stringify({ parecido: 40 }));
  const md = path.join(d, "informe.md");
  const r = correr(["--expediente", d, "--estructura", path.join(d, "est"), "--minimo", "90", "--anotar", "--md", md, "--json"]);
  assert.equal(r.codigo, 1);
  const j = JSON.parse(r.stdout);
  assert.equal(j.paridad, 81.25); // (3.5 + 3) / 8
  assert.equal(j.estructura, 60);
  assert.match(fs.readFileSync(path.join(d, "paridad", "historial.csv"), "utf8"), /^fecha,tipo,id,medida,valor,fuente\n\d{4}-\d\d-\d\d,paridad,global,porcentaje,81\.25,paridad\.mjs\n$/);
  assert.match(fs.readFileSync(md, "utf8"), /\| a \| 81\.25 % \| 2 \|/);
  assert.equal(mediana([3, 1, 2, 10]), 2.5);
});

test("«completa» se cruza con plan.csv: sin plan, sin fila o sin «pasa» cuenta como «funciona»", () => {
  const filas = [fila("F-001", "a", "vital", "completa", "R-01.feliz"), fila("F-002", "a", "esperada", "completa", "R-02.feliz R-02.t03")];
  const sinPlan = expediente(filas);
  const r = JSON.parse(correr(["--expediente", sinPlan, "--json"]).stdout);
  assert.equal(r.paridad, 70); // todo baja a «funciona»: 0.7
  assert.ok(r.avisos.some((a) => /no hay pruebas\/plan\.csv/.test(a)));
  assert.equal(correr(["--expediente", sinPlan, "--exige", "para-lanzar"]).codigo, 1);
  const vacio = expediente(filas, { "pruebas/plan.csv": plan(["R-01.feliz", ""], ["R-02.feliz", "pasa"]) });
  const r2 = JSON.parse(correr(["--expediente", vacio, "--json"]).stdout);
  assert.equal(r2.veredicto, "para-probar-con-gente"); // la vital queda en «funciona» y la esperada (sin R-02.t03) también: no llega a para-lanzar
  assert.ok(r2.avisos.some((a) => /R-02\.t03/.test(a)));
  const todo = expediente(filas, { "pruebas/plan.csv": plan(["R-01.feliz", "pasa"], ["R-02.feliz", "pasa"], ["R-02.t03", "pasa"]) });
  const r3 = JSON.parse(correr(["--expediente", todo, "--json"]).stdout);
  assert.equal(r3.paridad, 100);
  assert.equal(r3.veredicto, "para-lanzar");
});
