// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// candados.mjs (skill backend): un árbol de fixture por candado, un .env ilegible que el script nunca abre ni
// muestra, y códigos de salida. Las llaves «reales» se arman en la prueba para no dejar nada con esa forma escrito.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisarCandados, esEnvPrivado, esRutaDeAvisos, leerEnvEjemplo } from "../skills/backend/scripts/candados.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "backend", "scripts", "candados.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};
const escribir = (base, rel, contenido) => {
  const r = path.join(base, rel);
  fs.mkdirSync(path.dirname(r), { recursive: true });
  fs.writeFileSync(r, contenido);
};

const ENV_EJEMPLO = `# Llaves de Tilde. Valores reales solo en .env (nunca en git).
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
MERCADOPAGO_ACCESS_TOKEN=
MERCADOPAGO_FIRMA_AVISOS=
PAGOS_MODO=prueba
`;

/** Una app de Tilde que pasa los siete candados. */
function app() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "candados-"));
  const a = path.join(dir, "clon");
  escribir(a, "package.json", JSON.stringify({ name: "tilde", dependencies: { "@supabase/supabase-js": "^2.0.0", next: "^15.0.0" } }));
  escribir(a, ".gitignore", "node_modules\n.next\n.env*\n!.env.example\n");
  escribir(a, ".env.example", ENV_EJEMPLO);
  escribir(a, "supabase/migrations/0001_habitos.sql", "create table public.habitos (id uuid primary key);\nalter table public.habitos enable row level security;\n");
  escribir(a, "lib/servidor.ts", "export const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;\nexport const modo = process.env.PAGOS_MODO;\n");
  escribir(a, "components/ListaHabitos.tsx", '"use client";\nconst url = process.env.NEXT_PUBLIC_SUPABASE_URL;\nexport default function L() { return null; }\n');
  escribir(a, "components/AvisoBreve.tsx", "export function AvisoBreve() { return null; }\n");
  escribir(
    a,
    "app/api/webhooks/mercadopago/route.ts",
    'import crypto from "node:crypto";\nexport async function POST(req) {\n  const firma = req.headers.get("x-signature");\n  const esperada = crypto.createHmac("sha256", process.env.MERCADOPAGO_FIRMA_AVISOS).update("x").digest("hex");\n  if (!crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return new Response(null, { status: 401 });\n  return new Response(null, { status: 200 });\n}\n',
  );
  return { dir, a };
}

test("--help 0; bandera rara 2; app que no existe 2", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr(["--rapido"]).codigo, 2);
  assert.equal(correr(["--app", "/no/existe/la/app"]).codigo, 2);
});

test("la app de Tilde pasa los siete (y se encuentra sola desde la carpeta del proyecto)", () => {
  const { dir, a } = app();
  assert.deepEqual(revisarCandados(a).errores, []);
  const r = correr([], dir);
  assert.equal(r.codigo, 0, r.salida);
});

test("candado 1: variable pública con nombre de secreto", () => {
  const { a } = app();
  fs.appendFileSync(path.join(a, ".env.example"), "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE=\n");
  escribir(a, "lib/otra.ts", "export const x = import.meta.env.VITE_STRIPE_SECRET;\n");
  const e = revisarCandados(a).errores;
  assert.ok(e.some((x) => /candado 1: NEXT_PUBLIC_SUPABASE_SERVICE_ROLE/.test(x)));
  assert.ok(e.some((x) => /candado 1: VITE_STRIPE_SECRET/.test(x)));
});

test("candado 2: variable usada sin documentar (NODE_ENV no cuenta)", () => {
  const { a } = app();
  escribir(a, "lib/correo.ts", 'export const k = process.env["CORREO_LLAVE"];\nexport const m = process.env.NODE_ENV;\n');
  const e = revisarCandados(a).errores;
  assert.ok(e.some((x) => /candado 2: CORREO_LLAVE se usa en lib\/correo\.ts/.test(x)));
  assert.ok(!e.some((x) => /NODE_ENV/.test(x)));
});

test("candado 3: llave de servidor en un archivo de cliente", () => {
  const { a } = app();
  escribir(a, "app/panel/page.tsx", '"use client";\nconst k = process.env.SUPABASE_SERVICE_ROLE_KEY;\n');
  assert.ok(revisarCandados(a).errores.some((x) => /candado 3: app\/panel\/page\.tsx .* SUPABASE_SERVICE_ROLE_KEY/.test(x)));
});

test("candado 4: tabla sin seguridad por fila en las migraciones de Supabase", () => {
  const { a } = app();
  escribir(a, "supabase/migrations/0002_marcas.sql", "create table if not exists marcas (id uuid primary key);\n-- alter table marcas enable row level security;\n");
  assert.ok(revisarCandados(a).errores.some((x) => /candado 4: la tabla marcas/.test(x)));
});

test("candado 5: aviso entrante sin firma; un componente «AvisoBreve» no es una ruta de avisos", () => {
  assert.ok(esRutaDeAvisos("app/api/avisos/route.ts"));
  assert.ok(!esRutaDeAvisos("components/AvisoBreve.tsx"));
  const { a } = app();
  escribir(a, "app/api/webhooks/stripe/route.ts", "export async function POST(req) { const cuerpo = await req.json(); return Response.json(cuerpo); }\n");
  const e = revisarCandados(a).errores;
  assert.ok(e.some((x) => /candado 5: app\/api\/webhooks\/stripe\/route\.ts/.test(x)));
  assert.equal(e.filter((x) => /candado 5/.test(x)).length, 1);
});

test("candado 6: .gitignore sin .env, y un .env seguido por git", () => {
  const { a } = app();
  escribir(a, ".gitignore", "node_modules\n");
  assert.ok(revisarCandados(a).errores.some((x) => /candado 6: \.gitignore no trae/.test(x)));
  const git = spawnSync("git", ["--version"]);
  if (git.status !== 0) return;
  const g = (...args) => spawnSync("git", ["-C", a, ...args], { encoding: "utf8" });
  g("init", "-q");
  escribir(a, ".env.production", "PAGOS_MODO=prueba\n");
  g("add", "-f", ".env.production");
  assert.ok(revisarCandados(a).errores.some((x) => /candado 6: \.env\.production está guardado en git/.test(x)));
});

test("candado 7: sin PAGOS_MODO=prueba o con un valor que parece llave real", () => {
  const { a } = app();
  const real = "APP_USR-" + "1234567890".repeat(2);
  escribir(a, ".env.example", ENV_EJEMPLO.replace("PAGOS_MODO=prueba", "PAGOS_MODO=produccion").replace("MERCADOPAGO_ACCESS_TOKEN=", `MERCADOPAGO_ACCESS_TOKEN=${real}`));
  const e = revisarCandados(a).errores;
  assert.ok(e.some((x) => /candado 7: \.env\.example debe traer PAGOS_MODO=prueba/.test(x)));
  assert.ok(e.some((x) => /candado 7: MERCADOPAGO_ACCESS_TOKEN .* forma de llave real/.test(x)));
  assert.ok(!e.some((x) => x.includes(real)));
});

test("falta .env.example: no pasa", () => {
  const { a } = app();
  fs.rmSync(path.join(a, ".env.example"));
  assert.ok(revisarCandados(a).errores.some((x) => /falta \.env\.example/.test(x)));
});

test("un .env ilegible no detiene al script y nada de él aparece en la salida", () => {
  const { a } = app();
  const secreto = "sk_live_" + "NOLOMUESTRES".repeat(3);
  const env = path.join(a, ".env");
  fs.writeFileSync(env, `STRIPE_SECRET_KEY=${secreto}\n`);
  fs.chmodSync(env, 0o000);
  fs.writeFileSync(path.join(a, ".env.local"), `OTRA=${secreto}\n`);
  try {
    assert.ok(esEnvPrivado(".env") && esEnvPrivado(".env.local") && !esEnvPrivado(".env.example"));
    const r = correr(["--app", a, "--json"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(!r.salida.includes("NOLOMUESTRES"));
    assert.ok(!r.salida.includes("STRIPE_SECRET_KEY"));
  } finally {
    fs.chmodSync(env, 0o600);
  }
});

test("leerEnvEjemplo entiende export, comillas y comentarios", () => {
  const v = leerEnvEjemplo('# hola\nexport A=1\nB="dos"\n  C = \n');
  assert.deepEqual([...v.entries()], [["A", "1"], ["B", "dos"], ["C", ""]]);
});
