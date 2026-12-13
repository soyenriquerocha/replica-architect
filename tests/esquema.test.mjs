// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// esquema.mjs (skill arquitectura): un caso malo y uno bueno por revisión, comentarios que no cuentan, nombres con
// esquema y comillas, y códigos de salida.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisarEsquema, limpiarSql, leerEsquema } from "../skills/arquitectura/scripts/esquema.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "arquitectura", "scripts", "esquema.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};

const BUENO = `
-- Esquema de Tilde (hábitos)
create type estado_habito as enum ('activo', 'pausado', 'archivado');

create table public.personas (
  id uuid default gen_random_uuid() primary key,
  correo text not null unique,
  creado_en timestamptz not null default now()
);

create table public.habitos (
  id uuid default gen_random_uuid() primary key,
  persona_id uuid not null references public.personas(id) on delete cascade,
  nombre text not null check (char_length(nombre) <= 80),
  estado estado_habito not null default 'activo',
  creado_en timestamptz not null default now()
);
create index habitos_persona_idx on public.habitos (persona_id);

create table suscripciones (
  id bigint generated always as identity primary key,
  persona_id uuid not null,
  monto_centavos integer not null,
  moneda text not null default 'MXN',
  status text not null check (status in ('prueba', 'activa', 'cancelada')),
  created_at timestamp with time zone default now(),
  constraint suscripciones_persona_fk foreign key (persona_id) references personas(id) on delete restrict
);
create index on suscripciones (persona_id);

alter table public.personas enable row level security;
alter table public.habitos enable row level security;
alter table suscripciones enable row level security;
create policy "cada quien lo suyo" on public.personas for select using (auth.uid() = id);
create policy "habitos propios" on public.habitos for all using (auth.uid() = persona_id);
create policy suscripcion_propia on suscripciones for select using (auth.uid() = persona_id);

create function tocar() returns trigger as $$
begin
  -- create table trampa (x int);
  return new;
end;
$$ language plpgsql;
`;

const pasa = (sql, o) => revisarEsquema(sql, o);

test("el esquema bueno pasa, incluso con --rls", () => {
  const r = pasa(BUENO, { rls: true });
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual(r.tablas.sort(), ["habitos", "personas", "suscripciones"]);
});

test("tabla sin llave primaria", () => {
  const r = pasa("create table marcas (habito_id uuid, dia date, creado_en timestamptz);");
  assert.ok(r.errores.some((e) => /marcas: no tiene llave primaria/.test(e)));
  assert.ok(!pasa("create table marcas (habito_id uuid, dia date, creado_en timestamptz, primary key (habito_id, dia));").errores.length);
});

test("dinero con decimales o sin moneda", () => {
  const r = pasa("create table planes (id int primary key, precio numeric(10,2), creado_en timestamptz);");
  assert.ok(r.errores.some((e) => /planes\.precio: el dinero va como entero/.test(e)));
  assert.ok(r.errores.some((e) => /planes: guarda dinero pero no tiene columna «moneda»/.test(e)));
  const bien = pasa("create table planes (id int primary key, precio_centavos bigint, moneda text, creado_en timestamptz);");
  assert.deepEqual(bien.errores, []);
});

test("llave foránea sin on delete, en línea y como restricción", () => {
  const r = pasa(`create table a (id int primary key, creado_en timestamptz);
    create table b (id int primary key, a_id int references a(id), creado_en timestamptz);
    create table c (id int primary key, a_id int, creado_en timestamptz, foreign key (a_id) references a(id));`);
  assert.ok(r.errores.some((e) => /tabla b\.a_id: la llave foránea/.test(e)));
  assert.ok(r.errores.some((e) => /tabla c: la llave foránea \(a_id\)/.test(e)));
});

test("con --rls: sin seguridad por fila o sin política no pasa; sin --rls no se exige", () => {
  const sql = "create table notas (id int primary key, creado_en timestamptz);";
  assert.deepEqual(pasa(sql).errores, []);
  const r = pasa(sql, { rls: true });
  assert.ok(r.errores.some((e) => /enable row level security/.test(e)));
  assert.ok(r.errores.some((e) => /ninguna política/.test(e)));
});

test("avisos: timestamp sin zona, foránea sin índice, sin fecha de creación", () => {
  const r = pasa(`create table a (id int primary key, visto timestamp);
    create table b (id int primary key, a_id int references a(id) on delete cascade, creado_en timestamptz);`);
  assert.ok(r.avisos.some((a) => /a\.visto: usa «timestamptz»/.test(a)));
  assert.ok(r.avisos.some((a) => /tabla a: no tiene fecha de creación/.test(a)));
  assert.ok(r.avisos.some((a) => /b\.a_id: columna foránea sin índice/.test(a)));
});

test("avisos: estado sin check ni enum; nombres con mayúsculas o reservados", () => {
  const r = pasa(`create table "Tareas" (id int primary key, estado text, "order" int, creado_en timestamptz);
    create table "user" (id int primary key, creado_en timestamptz);`);
  assert.ok(r.avisos.some((a) => /Tareas\.estado: un estado sin «check»/.test(a)));
  assert.ok(r.avisos.some((a) => /«Tareas» obliga a usar comillas/.test(a)));
  assert.ok(r.avisos.some((a) => /«order» es palabra reservada/.test(a)));
  assert.ok(r.avisos.some((a) => /«user» es palabra reservada/.test(a)));
});

test("un create table dentro de un comentario o de un texto no cuenta", () => {
  const sql = "/* create table fantasma (x int); */\n-- create table otro (y int);\ncreate table real_ (id int primary key, nota text default 'create table no (z int)', creado_en timestamptz);";
  assert.deepEqual([...leerEsquema(sql).tablas.keys()], ["real_"]);
  assert.ok(!limpiarSql("select 'it''s'; -- hola").includes("hola"));
});

test("CLI: --help 0, bandera rara 2, archivo que no existe 2, malo 1, bueno 0, --estricto con avisos 1", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "esquema-"));
  fs.mkdirSync(path.join(dir, "trabajo", "expediente"), { recursive: true });
  fs.writeFileSync(path.join(dir, "trabajo", "expediente", "esquema.sql"), BUENO);
  fs.writeFileSync(path.join(dir, "malo.sql"), "create table x (nombre text);");
  fs.writeFileSync(path.join(dir, "aviso.sql"), "create table x (id int primary key);");
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr(["--quien"]).codigo, 2);
  assert.equal(correr(["--archivo", path.join(dir, "no.sql")]).codigo, 2);
  assert.equal(correr(["--rls"], dir).codigo, 0);
  assert.equal(correr(["--archivo", "malo.sql"], dir).codigo, 1);
  assert.equal(correr(["--archivo", "aviso.sql"], dir).codigo, 0);
  assert.equal(correr(["--archivo", "aviso.sql", "--estricto"], dir).codigo, 1);
  const j = JSON.parse(correr(["--archivo", "malo.sql", "--json"], dir).salida);
  assert.equal(j.pasa, false);
});

test("«total» o «saldo» solos no exigen moneda (solo avisan); con «precio» sí es dinero", () => {
  const sql = `create table rachas (
  id uuid primary key,
  total_marcas integer not null default 0,
  racha_total int not null default 0,
  creado_en timestamptz not null default now()
);`;
  const r = revisarEsquema(sql);
  assert.deepEqual(r.errores, []);
  assert.ok(r.avisos.some((a) => /total_marcas: si guarda dinero/.test(a)));
  const r2 = revisarEsquema(sql.replace("racha_total int", "precio_total int"));
  assert.ok(r2.errores.some((e) => /moneda/.test(e)));
});

test("una política «using (true)» da aviso", () => {
  const sql = `create table notas (id uuid primary key, creado_en timestamptz not null default now());
alter table notas enable row level security;
create policy "todos" on notas for select using (true);`;
  const r = revisarEsquema(sql, { rls: true });
  assert.deepEqual(r.errores, []);
  assert.ok(r.avisos.some((a) => /using \(true\)/.test(a)));
  const bien = revisarEsquema(sql.replace("using (true)", "using (auth.uid() = id)"), { rls: true });
  assert.ok(!bien.avisos.some((a) => /using \(true\)/.test(a)));
});
