// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// antes-de-subir.mjs con scripts de mentira en ARQ_REPLICA_SKILLS: todo verde, uno en rojo, hermano ausente, la
// lista de producción, la ficha que solo corre si existe y el JSON con cada compuerta.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisarLista } from "../skills/despliegue/scripts/antes-de-subir.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "despliegue", "scripts", "antes-de-subir.mjs");
const HERMANOS = [["reconocer", "matriz.mjs"], ["paridad", "paridad.mjs"], ["pruebas", "pruebas.mjs"], ["marca-propia", "barrido.mjs"], ["backend", "candados.mjs"], ["pruebas", "solo-local.mjs"], ["lanzamiento", "ficha.mjs"]];

// Cada script de mentira anota sus argumentos en llamadas.log y sale con el código que le digamos.
function skillsFalsas(codigos = {}, { sin = [] } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "skills-"));
  for (const [skill, script] of HERMANOS) {
    if (sin.includes(script)) continue;
    const ruta = path.join(d, skill, "scripts", script);
    fs.mkdirSync(path.dirname(ruta), { recursive: true });
    const codigo = codigos[script] ?? 0;
    fs.writeFileSync(ruta, `import fs from "node:fs";\nfs.appendFileSync(${JSON.stringify(path.join(d, "llamadas.log"))}, ${JSON.stringify(script)} + " " + process.argv.slice(2).join(" ") + "\\n");\nif (${codigo}) console.log("falló ${script}");\nprocess.exit(${codigo});\n`);
  }
  return d;
}
function expediente({ ficha = false, lista = null } = {}) {
  const e = fs.mkdtempSync(path.join(os.tmpdir(), "exp-"));
  if (ficha) { fs.mkdirSync(path.join(e, "lanzamiento")); fs.writeFileSync(path.join(e, "lanzamiento", "ficha.json"), "{}"); }
  if (lista !== null) { fs.mkdirSync(path.join(e, "despliegue")); fs.writeFileSync(path.join(e, "despliegue", "lista.md"), lista); }
  return e;
}
const correr = (skills, args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", env: { ...process.env, ARQ_REPLICA_SKILLS: skills } });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};
const llamadas = (skills) => fs.readFileSync(path.join(skills, "llamadas.log"), "utf8");

test("todo verde = 0 y el JSON trae cada compuerta", () => {
  const s = skillsFalsas();
  const e = expediente();
  const r = correr(s, ["--destino", "vista-previa", "--expediente", e, "--app", "clon", "--json"]);
  assert.equal(r.codigo, 0, r.stdout);
  const j = JSON.parse(r.stdout);
  assert.deepEqual(j.compuertas.map((c) => c.id), ["matriz", "paridad", "fallos", "barrido", "marca", "candados", "solo-local", "ficha"]);
  assert.equal(j.compuertas.find((c) => c.id === "ficha").resultado, "saltada");
  assert.match(llamadas(s), /paridad\.mjs --expediente \S+ --exige para-probar-con-gente/);
  assert.match(llamadas(s), /pruebas\.mjs fallos --expediente \S+\n/);
  assert.doesNotMatch(llamadas(s), /ficha\.mjs/);
  assert.doesNotMatch(llamadas(s), /--produccion/);
});

test("uno en rojo = 1 y lo nombra con la skill que lo arregla", () => {
  const s = skillsFalsas({ "barrido.mjs": 1 });
  const r = correr(s, ["--destino", "vista-previa", "--expediente", expediente(), "--app", "clon"]);
  assert.equal(r.codigo, 1);
  assert.match(r.stdout, /\| barrido \| no pasa \| marca-propia \|/);
  assert.match(r.stdout, /falló barrido\.mjs/);
});

test("hermano ausente = 1 y lo dice", () => {
  const s = skillsFalsas({}, { sin: ["candados.mjs"] });
  const r = correr(s, ["--destino", "vista-previa", "--expediente", expediente(), "--json"]);
  assert.equal(r.codigo, 1);
  const c = JSON.parse(r.stdout).compuertas.find((x) => x.id === "candados");
  assert.match(c.detalle, /falta la skill backend/);
});

test("casilla sin marcar falla en produccion y no en vista-previa; produccion pide para-lanzar y sin graves", () => {
  const s = skillsFalsas();
  const e = expediente({ lista: "- [x] Base de datos de producción separada\n- [ ] Respaldo encendido\n" });
  assert.equal(correr(s, ["--destino", "vista-previa", "--expediente", e]).codigo, 0);
  const r = correr(s, ["--destino", "produccion", "--expediente", e, "--json"]);
  assert.equal(r.codigo, 1);
  assert.match(JSON.parse(r.stdout).compuertas.find((c) => c.id === "lista").detalle, /Respaldo encendido/);
  assert.match(llamadas(s), /--exige para-lanzar/);
  assert.match(llamadas(s), /fallos --expediente \S+ --sin-graves/);
  assert.match(llamadas(s), /pruebas\.mjs resumen --expediente \S+ --exige-todos/);
  assert.match(llamadas(s), /barrido\.mjs --expediente \S+ --revisar-marca --produccion/);
  assert.ok(JSON.parse(r.stdout).compuertas.some((c) => c.id === "recorridos"));
  fs.writeFileSync(path.join(e, "despliegue", "lista.md"), "- [x] Base\n- [X] Respaldo\n");
  assert.equal(correr(s, ["--destino", "produccion", "--expediente", e]).codigo, 0);
  assert.equal(correr(s, ["--destino", "produccion", "--expediente", expediente()]).codigo, 1); // sin lista
});

test("con ficha.json corre la ficha; --anotar escribe el registro", () => {
  const s = skillsFalsas({ "ficha.mjs": 1 });
  const e = expediente({ ficha: true });
  const r = correr(s, ["--destino", "vista-previa", "--expediente", e, "--anotar"]);
  assert.equal(r.codigo, 1);
  assert.match(llamadas(s), /ficha\.mjs --archivo/);
  assert.match(fs.readFileSync(path.join(e, "despliegue", "registro.md"), "utf8"), /compuerta vista-previa: no pasa[\s\S]*\| ficha \| no pasa \| lanzamiento \|/);
});

test("--help 0; destino raro o ausente 2; revisarLista", () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--help"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT]).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--destino", "luna"]).status, 2);
  assert.deepEqual(revisarLista("texto\n* [ ] a\n- [x] b"), { pendientes: ["a"], marcadas: ["b"] });
});
