// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Subagentes del plugin (agents/): revisor de solo lectura y los tres especialistas con los mismos tools, model y
// effort que sus gemelos de la plantilla, sin campos de la entrevista y con su línea en inglés.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENTES = ["arquitecto-tecnico", "probador", "investigador-de-resenas"];
const fm = (f) => fs.readFileSync(f, "utf8").match(/^---\n([\s\S]*?)\n---/)[1];
const campo = (t, c) => t.match(new RegExp(`^${c}:\\s*(.+)$`, "m"))?.[1]?.trim();

test("revisor: solo lectura, sonnet, y revisa marca.json, reglas de réplica y herramientas", () => {
  const texto = fs.readFileSync(path.join(RAIZ, "agents", "revisor.md"), "utf8");
  assert.equal(campo(fm(path.join(RAIZ, "agents", "revisor.md")), "tools"), "Read, Grep, Glob");
  assert.equal(campo(fm(path.join(RAIZ, "agents", "revisor.md")), "model"), "sonnet");
  assert.match(texto, /marca\.json/);
  assert.match(texto, /Reglas de réplica/);
  assert.match(texto, /trabajo\/expediente\/referencia\//);
});

test("especialistas del plugin: campos completos, iguales a la plantilla, sin campos de entrevista", () => {
  for (const a of AGENTES) {
    const plugin = path.join(RAIZ, "agents", `${a}.md`);
    const plantilla = path.join(RAIZ, "plantilla-agente", ".claude", "agents", `${a}.md`);
    const p = fm(plugin);
    const q = fm(plantilla);
    assert.equal(campo(p, "name"), a);
    assert.equal(campo(p, "memory"), "project", a);
    for (const c of ["tools", "model", "effort"]) assert.equal(campo(p, c), campo(q, c), `${a}: ${c}`);
    assert.match(p, /EN: /, `${a}: línea en inglés`);
    assert.doesNotMatch(fs.readFileSync(plugin, "utf8"), /«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»/, a);
    const tools = campo(p, "tools").split(",").map((x) => x.trim());
    assert.equal(tools.includes("Bash"), a === "probador", `${a}: Bash`);
    if (a === "investigador-de-resenas") assert.ok(!tools.some((x) => /Web/.test(x)), "sin web");
  }
});
