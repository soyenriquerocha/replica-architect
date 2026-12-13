// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// ritmo.mjs (skill evolucionar): medianas hechas a mano, la banda de ±20 %, no proyecta con 2 puntos, sí con 3, y un
// historial vacío no truena.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analizar, leerCsv, mediana, seSale, semanaDe, tiposDesdeMapa, BANDA, MIN_PUNTOS } from "../skills/evolucionar/scripts/ritmo.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "evolucionar", "scripts", "ritmo.mjs");
const correr = (args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};
function expediente(historial, mapa) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ritmo-"));
  fs.mkdirSync(path.join(d, "paridad"), { recursive: true });
  if (historial !== null) fs.writeFileSync(path.join(d, "paridad", "historial.csv"), historial);
  if (mapa) fs.writeFileSync(path.join(d, "mapa.md"), mapa);
  return d;
}
const CAB = "fecha,tipo,id,medida,valor,fuente\n";

test("--help sale con 0; argumentos raros con 2; sin historial con 1", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr(["--nada"]).codigo, 2);
  assert.equal(correr(["--desde", "12/12/2026"]).codigo, 2);
  const r = correr(["--expediente", expediente(null)]);
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /No encontré/);
});

test("mediana a mano: impar, par y vacía", () => {
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
  assert.equal(mediana([]), null);
});

test("banda de ±20 %: el borde cuenta, lo de adentro no", () => {
  assert.equal(BANDA, 0.2);
  assert.equal(seSale(6, 5), "arriba"); // 6 = 5 × 1,2
  assert.equal(seSale(4, 5), "abajo"); // 4 = 5 × 0,8
  assert.equal(seSale(5.5, 5), null);
  assert.equal(seSale(4.5, 5), null);
});

test("semanas empiezan en lunes y el tipo sale de mapa.md", () => {
  assert.equal(semanaDe("2026-12-13"), "2026-12-07"); // domingo → lunes anterior
  assert.equal(semanaDe("2026-12-14"), "2026-12-14");
  const tipos = tiposDesdeMapa("### P-01 Lista de hábitos\ntexto\n### P-02 Nuevo hábito\nTipo: formulario\n## Otra cosa\nTipo: tablero\n");
  assert.deepEqual(tipos, { "P-01": "lista", "P-02": "formulario" });
});

test("pantallas: por semana, mediana por tipo y las que se salen", () => {
  const csv = CAB + [
    "2026-12-07,pantalla,P-01,vueltas,2,cierre.mjs",
    "2026-12-08,pantalla,P-02,vueltas,5,cierre.mjs",
    "2026-12-15,pantalla,P-03,vueltas,3,cierre.mjs",
    "2026-12-16,pantalla,P-04,vueltas,3,cierre.mjs",
  ].join("\n");
  const r = analizar(leerCsv(csv), { tipos: { "P-01": "lista", "P-02": "formulario", "P-03": "lista" } });
  assert.equal(r.pantallas_cerradas, 4);
  assert.deepEqual(r.por_semana, { "2026-12-07": 2, "2026-12-14": 2 });
  assert.equal(r.mediana_vueltas, 3); // [2,3,3,5] → (3+3)/2
  const lista = r.por_tipo.find((t) => t.tipo === "lista");
  assert.equal(lista.mediana_vueltas, 2.5);
  assert.deepEqual(r.se_salen.map((p) => [p.id, p.se_sale]), [["P-01", "abajo"], ["P-02", "arriba"]]);
  assert.equal(r.por_tipo.find((t) => t.tipo === "sin tipo").pantallas, 1);
});

test("paridad: con 2 puntos no proyecta; con 3 sí, y --desde filtra", () => {
  const dos = CAB + "2026-12-01,paridad,global,porcentaje,20,paridad.mjs\n2026-12-08,paridad,global,porcentaje,30,paridad.mjs\n";
  const r2 = analizar(leerCsv(dos));
  assert.equal(MIN_PUNTOS, 3);
  assert.equal(r2.proyeccion.puede, false);
  assert.match(r2.proyeccion.motivo, /2 punto/);
  const tres = dos + "2026-12-15,paridad,global,porcentaje,40,paridad.mjs\n";
  const r3 = analizar(leerCsv(tres));
  assert.equal(r3.proyeccion.puede, true);
  assert.ok(Math.abs(r3.proyeccion.ritmo_semanal - 10) < 1e-9);
  assert.equal(r3.proyeccion.semanas, 5); // de 40 a 85 a 10 por semana → 4,5 → 5
  assert.equal(analizar(leerCsv(tres), { desde: "2026-12-08" }).proyeccion.puede, false);
});

test("fallos abiertos: el último conteo de cada gravedad", () => {
  const csv = CAB + "2026-12-01,fallos,grave,abiertos,4,pruebas.mjs\n2026-12-09,fallos,grave,abiertos,1,pruebas.mjs\n2026-12-09,fallos,bloquea,abiertos,0,pruebas.mjs\n";
  const r = analizar(leerCsv(csv));
  assert.deepEqual(r.fallos_abiertos, { grave: { abiertos: 1, fecha: "2026-12-09" }, bloquea: { abiertos: 0, fecha: "2026-12-09" } });
});

test("archivo vacío, solo cabecera o con BOM y CRLF no truena", () => {
  for (const contenido of ["", CAB, "﻿" + CAB.replace("\n", "\r\n") + "2026-12-07,pantalla,P-01,vueltas,2,cierre.mjs\r\n"]) {
    const r = correr(["--expediente", expediente(contenido), "--json"]);
    assert.equal(r.codigo, 0, r.stderr);
    const j = JSON.parse(r.stdout);
    assert.equal(j.ok, true);
    assert.equal(j.proyeccion.puede, false);
  }
  const texto = correr(["--expediente", expediente("")]);
  assert.match(texto.stdout, /Todavía no hay datos/);
});
