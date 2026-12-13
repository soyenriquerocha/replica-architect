// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// matriz.mjs (skill reconocer): catálogos de funciones.csv, fuentes de lectura, cuenta propia con archivo, talla y
// sus cortes, CSV tramposo y códigos de salida. Fixtures propios con el ejemplo de la casa (Habitrek → Tilde).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leerCsv, calcularTalla, urlNoLectura } from "../skills/reconocer/scripts/matriz.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "reconocer", "scripts", "matriz.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};

const MAPA = `# Mapa de Habitrek
### P-01 Inicio
### P-02 Lista de hábitos
### P-03 Nuevo hábito
### R-01 Crear un hábito
- Nivel: vital
### R-02 Marcar el día
### E-01 Hábito
### E-02 Marca
## Integraciones
- correo de recordatorio
## Notas
- esto no es una integración
`;
const FUENTES = `id,tipo,url,consultada,aporta
FU-01,cuenta-propia,P-01.png P-02.png,2026-12-10,capturas de inicio y lista
FU-02,ayuda,https://ayuda.habitrek.example/crear-habito,2026-12-10,"campos del hábito: nombre, días y hora"
FU-03,precios,https://habitrek.example/precios,2026-12-10,plan gratis y plan pro
`;
const CAB = "id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota";
const FUNCIONES = `${CAB}
F-001,Crear hábito,habitos,vital,si,falta,P-03,,FU-02,original,
F-002,Marcar el día,habitos,vital,si,falta,P-02,,FU-01,original,
F-003,Ver la racha,habitos,esperada,si,falta,P-02,,FU-01 FU-02,original,
F-004,Recordatorio por correo,avisos,comoda,si,falta,,,FU-02,original,
F-005,Tema oscuro,ajustes,detalle,no,falta,,,,propia,
F-006,Retos con amigos,social,fuera,si,falta,,,FU-03,original,necesita-multitud: sin comunidad no sirve
`;

function expediente({ mapa = MAPA, fuentes = FUENTES, funciones = FUNCIONES, archivos = ["P-01.png", "P-02.png"] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "matriz-"));
  const exp = path.join(dir, "trabajo", "expediente");
  fs.mkdirSync(path.join(exp, "referencia"), { recursive: true });
  if (mapa != null) fs.writeFileSync(path.join(exp, "mapa.md"), mapa);
  if (fuentes != null) fs.writeFileSync(path.join(exp, "fuentes.csv"), fuentes);
  if (funciones != null) fs.writeFileSync(path.join(exp, "funciones.csv"), funciones);
  for (const a of archivos) fs.writeFileSync(path.join(exp, "referencia", a), "png");
  return { dir, exp };
}

test("--help sale con 0 y una bandera desconocida con 2", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr(["--nada"]).codigo, 2);
  assert.equal(correr(["--expediente", "/no/existe/aqui"]).codigo, 2);
});

test("el expediente válido pasa (desde la carpeta del proyecto, ruta por defecto)", () => {
  const { dir } = expediente();
  const r = correr([], dir);
  assert.equal(r.codigo, 0, r.salida);
  assert.match(r.salida, /Talla: chica/);
  assert.match(r.salida, /no un plazo/);
});

test("id repetido, nivel desconocido y «fuera» sin motivo no pasan", () => {
  const malas = FUNCIONES.replace("F-002,", "F-001,").replace("comoda", "urgente").replace("necesita-multitud:", "porque si:");
  const { exp } = expediente({ funciones: malas });
  const r = correr(["--expediente", exp, "--json"]);
  assert.equal(r.codigo, 1);
  const j = JSON.parse(r.salida);
  assert.ok(j.errores.some((e) => /repetido/.test(e)));
  assert.ok(j.errores.some((e) => /nivel «urgente»/.test(e)));
  assert.ok(j.errores.some((e) => /motivo/.test(e)));
});

test("evidencia que no existe, pantalla fuera del mapa y «completa» sin prueba", () => {
  const malas = FUNCIONES.replace("P-03,,FU-02", "P-09,,FU-77").replace("ajustes,detalle,no,falta", "ajustes,detalle,no,completa");
  const { exp } = expediente({ funciones: malas });
  const j = JSON.parse(correr(["--expediente", exp, "--json"]).salida);
  assert.ok(j.errores.some((e) => /FU-77/.test(e)));
  assert.ok(j.errores.some((e) => /P-09/.test(e)));
  assert.ok(j.errores.some((e) => /completa/.test(e)));
});

test("una URL que no es de lectura se rechaza; la api documentada en docs. se acepta", () => {
  assert.match(urlNoLectura("https://habitrek.example/api/v2/habitos", "sitio"), /llamada interna/);
  assert.match(urlNoLectura("https://habitrek.example/static/app.js", "sitio"), /\.js/);
  assert.match(urlNoLectura("https://habitrek.example/precios?session=abc", "precios"), /session/);
  assert.equal(urlNoLectura("https://docs.habitrek.example/api/habitos", "api-documentada"), null);
  // Instaladores, hosts de API y rutas privadas, aunque el host sea de documentación.
  assert.match(urlNoLectura("https://habitrek.example/descargas/app.apk", "sitio"), /\.apk/);
  assert.match(urlNoLectura("https://habitrek.example/app.ipa", "sitio"), /\.ipa/);
  assert.match(urlNoLectura("https://habitrek.example/app.xapk", "sitio"), /\.xapk/);
  assert.match(urlNoLectura("https://api.habitrek.example/v2/users", "sitio"), /API de la app/);
  assert.match(urlNoLectura("https://api.habitrek.example/v2/users", "api-documentada"), /API de la app/);
  assert.match(urlNoLectura("https://docs.habitrek.example/api/private.json", "api-documentada"), /llamada interna|\.json/);
  assert.match(urlNoLectura("https://developer.habitrek.example/spec.json", "api-documentada"), /\.json/);
  assert.equal(urlNoLectura("https://habitrek.example/precios", "precios"), null);
  const { exp } = expediente({ fuentes: FUENTES.replace("https://habitrek.example/precios", "https://habitrek.example/graphql") });
  const r = correr(["--expediente", exp, "--fuentes"]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /graphql/);
});

test("cuenta-propia sin su archivo en referencia/ no pasa", () => {
  const { exp } = expediente({ archivos: ["P-01.png"] });
  const r = correr(["--expediente", exp, "--fuentes"]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /referencia\/P-02\.png/);
});

test("demasiadas vitales es aviso; con --estricto no pasa", () => {
  const todas = FUNCIONES.replace(/,esperada,|,comoda,|,detalle,/g, ",vital,");
  const { exp } = expediente({ funciones: todas });
  assert.equal(correr(["--expediente", exp]).codigo, 0);
  const r = correr(["--expediente", exp, "--estricto"]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /no está priorizada/);
});

test("cortes de talla en 8/9, 20/21, 45/46 y 95/96; recortar desde «grande»", () => {
  const de = (n) => calcularTalla({ pantallas: Array(n).fill(0), recorridos: [], entidades: [], integraciones: [] });
  const con = (n) => de(n).talla;
  assert.equal(con(8), "mini");
  assert.equal(con(9), "chica");
  assert.equal(con(20), "chica");
  assert.equal(con(21), "mediana");
  assert.equal(con(45), "mediana");
  assert.equal(con(46), "grande");
  assert.equal(con(95), "grande");
  assert.equal(con(96), "enorme");
  assert.equal(de(45).recortar, false);
  assert.equal(de(46).recortar, true);
  assert.equal(de(96).recortar, true);
  const t = calcularTalla({ pantallas: [1, 2, 3], recorridos: [1, 2], entidades: [1, 2], integraciones: [1] });
  assert.equal(t.puntos, 3 + 4 + 3 + 4);
});

test("--talla cuenta solo lo que está bajo «## Integraciones»", () => {
  const { exp } = expediente();
  const j = JSON.parse(correr(["--expediente", exp, "--talla", "--json"]).salida);
  assert.equal(j.talla.integraciones, 1);
  assert.equal(j.talla.pantallas, 3);
});

test("CSV con comas entre comillas, acentos, BOM y CRLF", () => {
  const filas = leerCsv('﻿Id,Función,Nota\r\nF-001,"Crear, editar y borrar",año ñandú\r\nF-002,"dice ""hola""",\r\n');
  assert.deepEqual(filas, [
    { id: "F-001", funcion: "Crear, editar y borrar", nota: "año ñandú" },
    { id: "F-002", funcion: 'dice "hola"', nota: "" },
  ]);
  const { exp } = expediente({ funciones: FUNCIONES.replace(/\n/g, "\r\n") });
  assert.equal(correr(["--expediente", exp]).codigo, 0);
});

test("fecha imposible (30 de febrero) y fuentes.csv solo con la cabecera no pasan", () => {
  const { exp } = expediente({ fuentes: FUENTES.replace(/\d{4}-\d{2}-\d{2}/, "2026-02-30") });
  const r = correr(["--expediente", exp, "--fuentes"]);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /fecha/);
  const { exp: vacio } = expediente({ fuentes: "id,tipo,url,consultada,aporta\n" });
  const r2 = correr(["--expediente", vacio, "--fuentes"]);
  assert.equal(r2.codigo, 1);
  assert.match(r2.salida, /ninguna fuente/);
});
