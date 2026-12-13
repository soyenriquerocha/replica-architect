// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// solo-local.mjs (skill pruebas): el dominio de la original detectado en una prueba y en la configuración,
// localhost, dominio propio e inocuos pasan, host ajeno = error (aviso con --suave), evitar.dominios vacío = error,
// y códigos de salida.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hostsDe, clasificar, esArchivoDePrueba, destinoSinComprobar } from "../skills/pruebas/scripts/solo-local.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "pruebas", "scripts", "solo-local.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};
const escribir = (base, rel, contenido) => {
  const r = path.join(base, rel);
  fs.mkdirSync(path.dirname(r), { recursive: true });
  fs.writeFileSync(r, contenido);
};

const MARCA = { propia: { nombre: "Tilde", dominios: ["tilde.example"] }, evitar: { nombres: ["Habitrek"], dominios: ["habitrek.example", "[FALTA: otro dominio]"] } };

function proyecto() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "solo-local-"));
  escribir(dir, "trabajo/expediente/marca.json", JSON.stringify(MARCA));
  escribir(dir, "clon/playwright.config.ts", 'export default { use: { baseURL: "http://localhost:3000" } };\n');
  escribir(dir, "clon/e2e/habitos.spec.ts", 'test("crea", async ({ page }) => { await page.goto("http://127.0.0.1:3000/habitos"); });\n');
  escribir(dir, "clon/src/Pie.tsx", 'export const enlace = "https://habitrek.example";\n');
  return dir;
}

test("hostsDe y clasificar", () => {
  assert.deepEqual(hostsDe('a "http://localhost:3000/x" b https://App.Tilde.example/y http://[::1]:5173'), ["localhost", "app.tilde.example", "[::1]"]);
  const op = { propios: ["tilde.example"], evitar: ["habitrek.example"], permitidos: ["staging.mio.example"] };
  assert.equal(clasificar("localhost", op), "local");
  assert.equal(clasificar("app.habitrek.example", op), "original");
  assert.equal(clasificar("vista.tilde.example", op), "propio");
  assert.equal(clasificar("staging.mio.example", op), "propio");
  assert.equal(clasificar("ejemplo.org", op), "ajeno");
});

test("solo cuentan los archivos de prueba (un componente que enlaza a la original no es una prueba)", () => {
  assert.ok(esArchivoDePrueba("playwright.config.ts"));
  assert.ok(esArchivoDePrueba("e2e/habitos.spec.ts"));
  assert.ok(esArchivoDePrueba("src/lib/fecha.test.mjs"));
  assert.ok(esArchivoDePrueba("tests/apoyo.ts"));
  assert.ok(!esArchivoDePrueba("src/Pie.tsx"));
  const dir = proyecto();
  const r = correr([], dir);
  assert.equal(r.codigo, 0, r.salida);
});

test("el dominio de la original en una prueba es error", () => {
  const dir = proyecto();
  escribir(dir, "clon/e2e/comparar.spec.ts", 'await page.goto("https://app.habitrek.example/login");\n');
  const r = correr(["--json"], dir);
  assert.equal(r.codigo, 1);
  assert.ok(JSON.parse(r.salida).errores.some((e) => /e2e\/comparar\.spec\.ts:1: .*app\.habitrek\.example.*no se le corren robots/.test(e)));
});

test("el dominio de la original en la configuración es error", () => {
  const dir = proyecto();
  escribir(dir, "clon/playwright.config.ts", 'export default { use: { baseURL: "https://habitrek.example" } };\n');
  assert.equal(correr([], dir).codigo, 1);
});

test("dominio propio pasa; host ajeno es error (aviso con --suave); --permitir lo acepta; los inocuos pasan", () => {
  const dir = proyecto();
  escribir(dir, "clon/e2e/vista.spec.ts", 'await page.goto("https://vista.tilde.example/");\nawait page.goto("https://app.habitrek.io/");\nconst ns = "http://www.w3.org/2000/svg";\n');
  const r = correr(["--json"], dir);
  assert.equal(r.codigo, 1);
  const j = JSON.parse(r.salida);
  assert.equal(j.errores.length, 1);
  assert.match(j.errores[0], /app\.habitrek\.io/);
  const suave = JSON.parse(correr(["--json", "--suave"], dir).salida);
  assert.equal(suave.pasa, true);
  assert.equal(suave.avisos.length, 1);
  assert.equal(correr(["--estricto"], dir).codigo, 1, "--estricto se sigue aceptando");
  assert.equal(correr(["--permitir", "app.habitrek.io"], dir).codigo, 0);
  assert.equal(clasificar("www.w3.org", {}), "inocuo");
  assert.equal(clasificar("algo.test", {}), "inocuo");
});

test("un baseURL o un goto() que no se puede comprobar es error (aviso con --suave)", () => {
  const dir = proyecto();
  escribir(dir, "clon/playwright.config.ts", "export default { use: { baseURL: process.env.BASE_URL } };\n");
  const r = JSON.parse(correr(["--json"], dir).salida);
  assert.equal(r.pasa, false);
  assert.ok(r.errores.some((e) => /playwright\.config\.ts:1: no se puede comprobar .*process\.env\.BASE_URL.*localhost:PUERTO/.test(e)));
  const suave = JSON.parse(correr(["--json", "--suave"], dir).salida);
  assert.equal(suave.pasa, true);
  assert.equal(suave.avisos.length, 1);
  assert.equal(destinoSinComprobar("await page.goto(process.env.PLAYWRIGHT_BASE_URL + '/x');").grave, true);
  assert.equal(destinoSinComprobar("cy.visit(Cypress.env('url'))").grave, true);
  assert.equal(destinoSinComprobar("await page.goto(ruta);").grave, false);
  for (const ok of ['baseURL: "http://localhost:3000",', "baseUrl: `http://localhost:${PUERTO}`", 'await page.goto("/habitos");', "await page.goto(`/habitos/${id}`);", "// baseURL: process.env.X"])
    assert.equal(destinoSinComprobar(ok), null, ok);
});

test("sin evitar.dominios (o en [FALTA]) no pasa", () => {
  const dir = proyecto();
  escribir(dir, "trabajo/expediente/marca.json", JSON.stringify({ ...MARCA, evitar: { nombres: ["Habitrek"], dominios: ["[FALTA: dominio]"] } }));
  const r = correr([], dir);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /evitar\.dominios/);
});

test("CLI: --help 0, bandera rara 2, app que no existe 2", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr(["--todo"]).codigo, 2);
  assert.equal(correr(["--app", "/no/existe/esta/app"]).codigo, 2);
});
