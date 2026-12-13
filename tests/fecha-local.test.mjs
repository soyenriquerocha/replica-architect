// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Las fechas que escriben los scripts (FECHA, ESTADO.md, bitácora, historial.csv, registro.md, respaldos) salen en la
// hora LOCAL de la compu, no en UTC. Se prueba con TZ=America/Mexico_City a las 21:26 del 9 de marzo (03:26 UTC del 10).
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = [
  "skills/empezar/scripts/instalar.mjs",
  "skills/exportar/scripts/exportar.mjs",
  "skills/paridad/scripts/paridad.mjs",
  "skills/paridad/scripts/estructura.mjs",
  "skills/despliegue/scripts/antes-de-subir.mjs",
  "skills/oportunidad/scripts/resenas.mjs",
];

for (const rel of SCRIPTS) {
  test(`${rel}: hoyLocal y horaLocal usan la zona de la compu`, () => {
    const url = pathToFileURL(path.join(RAIZ, rel)).href;
    const codigo = `const m = await import(${JSON.stringify(url)}); const d = new Date("2026-03-10T03:26:00Z"); console.log(m.hoyLocal(d) + " " + m.horaLocal(d));`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", codigo], { encoding: "utf8", env: { ...process.env, TZ: "America/Mexico_City" } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), "2026-03-09 21:26");
  });
}
