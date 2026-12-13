// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// tokens.mjs (skill diseno): contraste WCAG, hex corto, transparencia rechazada, distancia de tono con la marca a
// evitar, grises, escala de letra, CSS estable, --arreglar y códigos de salida. Paleta propia de «Tilde».
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { contraste, leerColor, distanciaTono, escalaEsperada, revisarTokens, generarCss, arreglarTexto } from "../skills/diseno/scripts/tokens.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "diseno", "scripts", "tokens.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};

const TILDE = () => ({
  colores: {
    claro: {
      fondo: "#FFFBF5", superficie: "#FFFFFF", "superficie-alta": "#F5EFE6", borde: "#D6CFC4",
      texto: "#1F1A14", "texto-suave": "#5C5248", acento: "#C2410C", "sobre-acento": "#FFFFFF",
      exito: "#2B8A3E", aviso: "#B35C00", peligro: "#C92A2A", foco: "#C2410C",
    },
    oscuro: {
      fondo: "#171310", superficie: "#211C18", "superficie-alta": "#2C2621", borde: "#4A413A",
      texto: "#F5EFE6", "texto-suave": "#C9BFB3", acento: "#FF8A4C", "sobre-acento": "#1A0E07",
      exito: "#69DB7C", aviso: "#FFC078", peligro: "#FF8787", foco: "#FF8A4C",
    },
  },
  pares: [{ texto: "peligro", fondo: "fondo", uso: "normal" }],
  tipo: { familia: "Atkinson Hyperlegible, sans-serif", licencia: "OFL", base: 16, razon: 1.2, pasos: [13, 16, 19, 23, 28, 33, 40], campos: 16 },
  espacio: [4, 8, 12, 16, 20, 28, 40, 56],
  radio: { chico: 4, medio: 12, grande: 20 },
  sombra: { baja: "0 1px 2px rgb(0 0 0 / 0.08)", alta: "0 8px 24px rgb(0 0 0 / 0.12)" },
  movimiento: { rapido: 150, normal: 250, lento: 400 },
});

function proyecto(tokens = TILDE(), marca = null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tokens-"));
  fs.mkdirSync(path.join(dir, "trabajo", "expediente", "diseno"), { recursive: true });
  fs.writeFileSync(path.join(dir, "trabajo", "expediente", "diseno", "tokens.json"), JSON.stringify(tokens, null, 2));
  if (marca) fs.writeFileSync(path.join(dir, "trabajo", "expediente", "marca.json"), JSON.stringify(marca));
  return dir;
}

test("negro sobre blanco da 21; hex corto vale igual que el largo", () => {
  assert.equal(Number(contraste("#000000", "#FFFFFF").toFixed(2)), 21);
  assert.deepEqual(leerColor("#fa0"), leerColor("#FFAA00"));
});

test("un gris medio sobre blanco falla como texto normal y pasa como grande", () => {
  const t = TILDE();
  t.colores = { claro: { ...t.colores.claro } };
  t.pares = [{ texto: "borde", fondo: "superficie", uso: "grande" }];
  t.colores.claro.borde = "#888888";
  assert.deepEqual(revisarTokens(t).errores, []);
  t.pares[0].uso = "normal";
  assert.ok(revisarTokens(t).errores.some((e) => /borde sobre superficie da 3\.54:1/.test(e)));
});

test("un color con transparencia se rechaza con un mensaje claro", () => {
  assert.throws(() => leerColor("#D9480F80"), /transparencia/);
  assert.throws(() => leerColor("rgba(0,0,0,0.5)"), /transparencia/);
  assert.throws(() => leerColor("naranja"), /no es un color válido/);
  const t = TILDE();
  t.colores.claro.borde = "#0008";
  assert.ok(revisarTokens(t).errores.some((e) => /borde: .*transparencia/.test(e)));
});

test("tono cercano al de la original falla, lejano pasa; dos grises no cuentan", () => {
  assert.ok(distanciaTono("#3366FF", "#2F6BFF") < 45);
  assert.ok(distanciaTono("#C2410C", "#2F6BFF") >= 45);
  assert.equal(distanciaTono("#777777", "#7A7A7C"), null);
  const t = TILDE();
  assert.deepEqual(revisarTokens(t, { lejosDe: ["#2F6BFF"] }).errores, []);
  t.colores.claro.acento = "#2B5CE6";
  t.colores.claro["sobre-acento"] = "#FFFFFF";
  assert.ok(revisarTokens(t, { lejosDe: ["#2F6BFF"] }).errores.some((e) => /se parece al color de la original/.test(e)));
});

test("la escala de base 16 y razón 1.2 es 13/16/19/23/28/33/40; una escala distinta no pasa", () => {
  assert.deepEqual(escalaEsperada(16, 1.2), [13, 16, 19, 23, 28, 33, 40]);
  const t = TILDE();
  t.tipo.pasos = [12, 14, 16, 20, 28, 40, 48];
  assert.ok(revisarTokens(t).errores.some((e) => /tipo\.pasos debe ser 13, 16, 19, 23, 28, 33, 40/.test(e)));
  t.tipo = { ...TILDE().tipo, base: 10, razon: 1.2, pasos: escalaEsperada(10, 1.2), campos: 14 };
  const errores = revisarTokens(t).errores;
  assert.ok(errores.some((e) => /menos de 12 px/.test(e)));
  assert.ok(errores.some((e) => /tipo\.campos/.test(e)));
});

test("espacios que no son múltiplos de 4 y roles faltantes", () => {
  const t = TILDE();
  t.espacio = [4, 6, 8];
  delete t.colores.oscuro.foco;
  const errores = revisarTokens(t).errores;
  assert.ok(errores.some((e) => /espacio 6/.test(e)));
  assert.ok(errores.some((e) => /tema oscuro: falta el rol «foco»/.test(e)));
});

test("--arreglar propone un color que sí pasa", () => {
  const nuevo = arreglarTexto("#9A9087", "#FFFBF5", 4.5);
  assert.ok(nuevo);
  assert.ok(contraste(nuevo, "#FFFBF5") >= 4.5);
  const dir = proyecto({ ...TILDE(), colores: { claro: { ...TILDE().colores.claro, "texto-suave": "#9A9087" } } });
  const r = correr(["revisar", "--arreglar", "--escribir", "--json"], dir);
  assert.equal(r.codigo, 1);
  assert.equal(JSON.parse(r.salida).arreglos[0].rol, "texto-suave");
  assert.equal(correr(["revisar"], dir).codigo, 0);
});

test("css genera siempre lo mismo (instantánea)", () => {
  const css = generarCss(TILDE());
  const esperado = [
    "/* tokens.css: lo genera tokens.mjs desde tokens.json. No lo edites a mano: cambia tokens.json y vuelve a generarlo. */",
    ":root {",
    "  --color-fondo: #FFFBF5;", "  --color-superficie: #FFFFFF;", "  --color-superficie-alta: #F5EFE6;",
    "  --color-borde: #D6CFC4;", "  --color-texto: #1F1A14;", "  --color-texto-suave: #5C5248;",
    "  --color-acento: #C2410C;", "  --color-sobre-acento: #FFFFFF;", "  --color-exito: #2B8A3E;",
    "  --color-aviso: #B35C00;", "  --color-peligro: #C92A2A;", "  --color-foco: #C2410C;",
    "  --letra-familia: Atkinson Hyperlegible, sans-serif;",
    "  --letra-1: 13px;", "  --letra-2: 16px;", "  --letra-3: 19px;", "  --letra-4: 23px;", "  --letra-5: 28px;",
    "  --letra-6: 33px;", "  --letra-7: 40px;", "  --letra-campos: 16px;",
    "  --espacio-1: 4px;", "  --espacio-2: 8px;", "  --espacio-3: 12px;", "  --espacio-4: 16px;",
    "  --espacio-5: 20px;", "  --espacio-6: 28px;", "  --espacio-7: 40px;", "  --espacio-8: 56px;",
    "  --radio-chico: 4px;", "  --radio-medio: 12px;", "  --radio-grande: 20px;",
    "  --sombra-baja: 0 1px 2px rgb(0 0 0 / 0.08);", "  --sombra-alta: 0 8px 24px rgb(0 0 0 / 0.12);",
    "  --movimiento-rapido: 150ms;", "  --movimiento-normal: 250ms;", "  --movimiento-lento: 400ms;",
    "}",
    "",
    '[data-tema="oscuro"] {',
    "  --color-fondo: #171310;", "  --color-superficie: #211C18;", "  --color-superficie-alta: #2C2621;",
    "  --color-borde: #4A413A;", "  --color-texto: #F5EFE6;", "  --color-texto-suave: #C9BFB3;",
    "  --color-acento: #FF8A4C;", "  --color-sobre-acento: #1A0E07;", "  --color-exito: #69DB7C;",
    "  --color-aviso: #FFC078;", "  --color-peligro: #FF8787;", "  --color-foco: #FF8A4C;",
    "}",
    "",
  ].join("\n");
  assert.equal(css, esperado);
  const dir = proyecto();
  assert.equal(correr(["css"], dir).codigo, 0);
  assert.equal(fs.readFileSync(path.join(dir, "trabajo", "expediente", "diseno", "tokens.css"), "utf8"), esperado);
});

test("CLI: --help 0, sin orden 2, bandera rara 2, Tilde pasa 0, acento como la original 1 (desde marca.json)", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["revisar", "--color"]).codigo, 2);
  assert.equal(correr(["revisar", "--escribir"]).codigo, 2);
  const marca = { propia: { nombre: "Tilde" }, evitar: { colores: ["#2F6BFF", "[FALTA: segundo color]"] } };
  assert.equal(correr(["revisar"], proyecto(TILDE(), marca)).codigo, 0);
  const t = TILDE();
  t.colores.claro.acento = "#2F6BFF";
  const r = correr(["revisar"], proyecto(t, marca));
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /se parece al color de la original/);
  assert.equal(correr(["revisar", "--nivel", "aaa"], proyecto()).codigo, 1);
});
