// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La plantilla de réplicas: tres subagentes con memoria, solo el probador con Bash, reglas con paths:, settings sin
// permisos amplios, semillas del expediente que instalan como JSON válido con los valores de la entrevista, y un
// CLAUDE.md instalado de menos de 200 líneas que nombra cada skill de dominio.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLANTILLA = path.join(RAIZ, "plantilla-agente");
const INSTALAR = path.join(RAIZ, "skills", "empezar", "scripts", "instalar.mjs");
const leer = (...p) => fs.readFileSync(path.join(...p), "utf8");
const AGENTES = ["arquitecto-tecnico", "probador", "investigador-de-resenas"];
const SKILLS_DOMINIO = ["reconocer", "oportunidad", "marca-propia", "arquitectura", "diseno", "construir", "backend",
  "pruebas", "paridad", "lanzamiento", "despliegue"];

function frontmatter(texto) {
  const m = texto.match(/^---\n([\s\S]*?)\n---/);
  assert.ok(m, "sin frontmatter");
  return m[1];
}
const herramientas = (fm) => (fm.match(/^tools:\s*(.+)$/m)?.[1] || "").split(",").map((x) => x.trim()).filter(Boolean);

// El ejemplo de respuestas.json de la guía (Sofía) es el que se instala: así la guía y la plantilla no se separan.
function respuestasDeLaGuia() {
  const guia = leer(RAIZ, "skills", "empezar", "references", "plantilla-agente.md");
  const bloque = guia.match(/```json\n(\{\n {2}"NOMBRE"[\s\S]*?\n\})\n```/);
  assert.ok(bloque, "la guía trae el ejemplo de respuestas.json");
  return JSON.parse(bloque[1]);
}

test("tres subagentes con memory: project, model y effort; solo probador con Bash; investigador sin web", () => {
  for (const a of AGENTES) {
    const fm = frontmatter(leer(PLANTILLA, ".claude", "agents", `${a}.md`));
    assert.match(fm, new RegExp(`^name: ${a}$`, "m"), a);
    assert.match(fm, /^memory: project$/m, a);
    assert.match(fm, /^model: \S+$/m, a);
    assert.match(fm, /^effort: (low|medium|high)$/m, a);
    const t = herramientas(fm);
    assert.equal(t.includes("Bash"), a === "probador", `${a}: Bash solo en probador`);
    if (a === "investigador-de-resenas") assert.ok(!t.some((x) => /WebFetch|WebSearch/.test(x)), "sin web");
  }
});

test("las tres reglas llevan paths:", () => {
  const esperado = { "trabajo.md": "trabajo/**", "expediente.md": "trabajo/expediente/**", "codigo.md": "«CARPETA_APP»/**" };
  for (const [f, p] of Object.entries(esperado)) {
    assert.match(leer(PLANTILLA, ".claude", "rules", f), new RegExp(`^---\\npaths:\\n\\s+- "${p.replace(/[*.]/g, "\\$&")}"`), f);
  }
});

test("settings.json: hook de la guardia, ask para subir e instalar, allow angostos y nada amplio", () => {
  const s = JSON.parse(leer(PLANTILLA, ".claude", "settings.json"));
  const texto = JSON.stringify(s);
  assert.doesNotMatch(texto, /bypassPermissions|dontAsk/);
  for (const x of s.permissions.allow) {
    assert.doesNotMatch(x, /^(Bash|Write|Edit|Read)(\(\*\))?$|^mcp__/, `allow amplio: ${x}`);
    assert.match(x, /^Bash\((npm run (dev|build|lint)|npx playwright test|git (status|diff))\*\)$/, `allow inesperado: ${x}`);
  }
  for (const x of ["Bash(npm install*)", "Bash(vercel *)", "Bash(railway *)", "Bash(supabase db push*)", "Bash(eas *)"]) {
    assert.ok(s.permissions.ask.includes(x), x);
  }
  assert.match(texto, /\.claude\/hooks\/guardia\.mjs/);
  assert.match(leer(PLANTILLA, ".gitignore"), /^trabajo\/expediente\/referencia\/$/m);
});

test("instalada con el ejemplo de la guía: expediente válido, CLAUDE.md < 200 líneas y una fila por skill", () => {
  const datos = respuestasDeLaGuia();
  datos.TAJADA = 'crear hábitos y ver la "racha"'; // unas comillas no deben romper los .json instalados
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "plantilla-"));
  const destino = path.join(tmp, "proyecto");
  fs.mkdirSync(destino);
  const resp = path.join(tmp, "respuestas.json");
  fs.writeFileSync(resp, JSON.stringify(datos));
  const r = spawnSync(process.execPath, [INSTALAR, "--plantilla", PLANTILLA, "--destino", destino, "--datos", resp, "--si"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);

  const marca = JSON.parse(leer(destino, "trabajo", "expediente", "marca.json"));
  assert.deepEqual(marca.evitar.nombres, ["Habitrek"]);
  assert.deepEqual(marca.evitar.dominios, ["habitrek.example"]);
  assert.equal(marca.propia.nombre, "Tilde");
  const ruta = JSON.parse(leer(destino, "trabajo", "expediente", "ruta.json"));
  assert.equal(ruta.tajada, datos.TAJADA);
  assert.equal(ruta.carpeta_app, "clon");
  assert.equal(Object.keys(ruta.etapas).length, 11);
  assert.ok(Object.values(ruta.etapas).every((e) => e.estado === "pendiente"));
  assert.equal(ruta.siguiente, "reconocer");
  assert.match(leer(destino, "trabajo", "expediente", "funciones.csv"), /^id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota\n$/);
  assert.match(leer(destino, ".claude", "rules", "codigo.md"), /- "clon\/\*\*"/);

  const claude = leer(destino, "CLAUDE.md");
  assert.ok(claude.split("\n").length < 200);
  assert.doesNotMatch(claude, /«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»/);
  for (const s of SKILLS_DOMINIO.filter((x) => x !== "despliegue")) assert.match(claude, new RegExp(`skill \`${s}\``), s);
  assert.match(claude, /`\/replica-architect:despliegue`/);
  assert.match(claude, /### Reglas de réplica\n(?:\d\. .+\n(?: {3}.+\n)*){6}/);
  for (const a of AGENTES) assert.doesNotMatch(leer(destino, ".claude", "agents", `${a}.md`), /«[A-Z_]+»/);
});

test("settings: los deny de llaves nombran archivos concretos y dejan libre .env.example", () => {
  const deny = JSON.parse(leer(PLANTILLA, ".claude", "settings.json")).permissions.deny;
  for (const r of ["Read(./.env)", "Read(./.env.local)", "Read(./.env.production)", "Edit(./.env)", "Edit(./.env.local)", "Read(./**/.env)"])
    assert.ok(deny.includes(r), r);
  // Un comodín como ./.env.* también taparía ./.env.example, que backend escribe y candados.mjs exige.
  const tapa = (regla, archivo) => {
    const m = regla.match(/^(?:Read|Edit)\((.*)\)$/);
    if (!m) return false;
    const re = new RegExp("^" + m[1].replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "(?:.*/)?").replace(/\*/g, "[^/]*") + "$");
    return re.test(archivo);
  };
  for (const archivo of ["./.env.example", "./clon/.env.example", "./.env.sample"]) assert.ok(!deny.some((r) => tapa(r, archivo)), archivo);
  assert.ok(deny.some((r) => tapa(r, "./.env.staging.local")));
});
