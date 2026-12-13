// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La guardia del agente generado (plantilla-agente/.claude/hooks/) debe ser copia byte a byte de scripts/ (CONVENCIONES §8).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

for (const archivo of ["guardia.mjs", "guardia-reglas.json", "guardia-web.mjs"]) {
  test(`plantilla-agente/.claude/hooks/${archivo} es idéntico a scripts/${archivo}`, () => {
    const original = fs.readFileSync(path.join(RAIZ, "scripts", archivo));
    const copia = fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "hooks", archivo));
    assert.ok(original.equals(copia), `la copia de ${archivo} no coincide: vuelve a copiarla desde scripts/`);
  });
}
