// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// barrido.mjs: variantes del nombre, nombre corto, dominios, colores, tipografía, imágenes, carpetas saltadas,
// permitidos, excepciones, [FALTA…], --archivos, --revisar-marca y la app en la raíz del proyecto.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { patronNombre, patronDominio, coloresEn, deltaE, sinAcentos, nombreEn } from "../skills/marca-propia/scripts/barrido.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "marca-propia", "scripts", "barrido.mjs");
const escribir = (base, rel, contenido) => {
  fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true });
  fs.writeFileSync(path.join(base, rel), contenido);
};
const MARCA = {
  propia: { nombre: "Tilde", dominios: ["tilde.example"], colores: { acento: "#D9480F" } },
  evitar: { nombres: ["Habitrek", "[FALTA: segundo nombre]"], dominios: ["habitrek.example"], colores: ["#2F6BFF"], fuentes: ["Habit Sans"] },
  permitidos: [],
};
function proyecto(marca = MARCA) {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), "barrido-"));
  escribir(p, "trabajo/expediente/marca.json", JSON.stringify(marca));
  fs.mkdirSync(path.join(p, "clon"), { recursive: true });
  return p;
}
const correr = (p, args = []) => {
  const r = spawnSync(process.execPath, [SCRIPT, "--app", path.join(p, "clon"), "--expediente", path.join(p, "trabajo/expediente"), "--json", ...args], { encoding: "utf8" });
  return { codigo: r.status, j: r.stdout ? JSON.parse(r.stdout) : null, stderr: r.stderr };
};
const casa = (re, t) => nombreEn(sinAcentos(t), re);

test("variantes del nombre: mayúsculas, separadores, pegado y acentos", () => {
  const re = patronNombre("Habitrek");
  for (const t of ["HabiTrek", "HabitrekButton", "useHabitrek()", "habitrek-sync", "HABITREK", "Hábitrek", "habitrek2"]) assert.ok(casa(re, t), t);
  for (const t of ["habito", "trek", "habitat", "mihabitreks"]) assert.ok(!casa(re, t), t);
  const dos = patronNombre("HabiTrek");
  for (const t of ["habi_trek", "habi trek", "habi-trek", "habitrek", "HabiTrekButton"]) assert.ok(casa(dos, t), t);

});

test("nombre corto exige palabra completa", () => {
  const re = patronNombre("Ola");
  assert.ok(casa(re, "usa Ola hoy"));
  assert.ok(!casa(re, "bola de nieve"));
  assert.ok(!casa(patronNombre("Olas"), "bolas"));
});

test("palabras que solo contienen el nombre y usos técnicos comunes no cuentan", () => {
  const no = [["Linear", "background: linear-gradient(red, blue);"], ["Canva", "<canvas id=x>"], ["Zoom", "  zoom: 1.2;"],
    ["Medium", "font-weight: medium;"], ["Medium", 'class="font-medium"'], ["Asana", "una vida sana"], ["Uber", "la tuberia"], ["Loom", "bloom"]];
  for (const [n, t] of no) assert.ok(!casa(patronNombre(n), t), `${n} en «${t}»`);
  const si = [["Linear", "Importa tus tareas de Linear"], ["Uber", "Pide un Uber"], ["Zoom", "Llamada por Zoom"], ["Canva", "CanvaButton"]];
  for (const [n, t] of si) assert.ok(casa(patronNombre(n), t), `${n} en «${t}»`);
});

test("excepciones de marca.json: exentan solo ese texto, no el archivo", () => {
  const p = proyecto({ ...MARCA, evitar: { ...MARCA.evitar, nombres: ["Linear"] }, excepciones: [{ texto: "linear-scale", motivo: "función de la librería de gráficas" }, { texto: "sin motivo" }] });
  escribir(p, "clon/grafica.js", "import { linear-scale } from 'graficas';\nconst a = 'Linear';\n");
  const r = correr(p, ["--solo", "nombres"]);
  assert.equal(r.codigo, 1);
  assert.equal(r.j.errores, 1);
  assert.ok(r.j.hallazgos.some((h) => h.linea === 2));
  assert.ok(r.j.hallazgos.some((h) => /excepción sin texto o sin motivo/.test(h.detalle)));
});

test("app en la raíz del proyecto: salta CLAUDE.md, ESTADO.md, env.example, .mcp.json y las carpetas del agente", () => {
  const p = proyecto();
  for (const f of ["CLAUDE.md", "ESTADO.md", "env.example", ".mcp.json"]) escribir(p, f, "Réplica de Habitrek (habitrek.example)\n");
  escribir(p, "memoria/marca.md", "Habitrek\n");
  escribir(p, "src/app.js", "const nombre = 'Tilde';\n");
  const r = spawnSync(process.execPath, [SCRIPT, "--app", ".", "--json"], { encoding: "utf8", cwd: p });
  assert.equal(r.status, 0, r.stdout);
  escribir(p, "src/viejo.js", "// Habitrek\n");
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--app", "."], { encoding: "utf8", cwd: p }).status, 1);
  // Dentro de clon/ un CLAUDE.md sí cuenta.
  const q = proyecto();
  escribir(q, "clon/CLAUDE.md", "Habitrek\n");
  assert.equal(correr(q).codigo, 1);
});

test("dominio en URL, correo y subdominio", () => {
  const re = patronDominio("https://www.habitrek.example/");
  for (const t of ["https://habitrek.example/precios", "hola@habitrek.example", "api.habitrek.example", "'habitrek.example'"]) { re.lastIndex = 0; assert.ok(re.test(t), t); }
  re.lastIndex = 0;
  assert.ok(!re.test("mihabitrek.example.org.mx".replace("mihabitrek", "mi-otra")));
});

test("colores: hex corto y largo, rgb(), hsl() y cercano", () => {
  assert.deepEqual(coloresEn("color: #26f; fondo: #2f6bffcc")[1].rgb, [47, 107, 255]);
  assert.deepEqual(coloresEn("rgb(47, 107, 255)")[0].rgb, [47, 107, 255]);
  assert.equal(coloresEn("hsl(220, 100%, 59%)").length, 1);
  assert.ok(deltaE([47, 107, 255], [50, 110, 250]) < 6);
  const p = proyecto();
  escribir(p, "clon/estilos.css", ".a { color: #2F6BFF; }\n.b { color: rgb(47,107,255); }\n.c { color: #3270fc; }\n.d { color: #D9480F; }\n");
  const r = correr(p);
  assert.equal(r.codigo, 1);
  const col = r.j.hallazgos.filter((h) => h.tipo === "colores");
  assert.deepEqual(col.map((h) => [h.linea, h.gravedad]), [[1, "error"], [2, "error"], [3, "aviso"]]);
  assert.equal(correr(p, ["--tolerancia-color", "0", "--solo", "colores"]).j.hallazgos.filter((h) => h.gravedad === "aviso").length, 0);
});

test("tipografía, imagen igual a la referencia y nombre de archivo", () => {
  const p = proyecto();
  escribir(p, "clon/src/app.css", "body { font-family: 'Habit Sans', sans-serif; }\n");
  escribir(p, "trabajo/expediente/referencia/P-01.png", Buffer.from([137, 80, 78, 71, 1, 2, 3]));
  escribir(p, "clon/public/hero.png", Buffer.from([137, 80, 78, 71, 1, 2, 3]));
  escribir(p, "clon/src/BotonHabitrek.tsx", "export const Boton = () => null;\n");
  const r = correr(p);
  const tipos = r.j.hallazgos.map((h) => h.tipo).sort();
  assert.deepEqual(tipos, ["fuentes", "imagenes", "nombres"]);
  assert.equal(r.j.hallazgos.find((h) => h.tipo === "nombres").linea, 0);
});

test("carpetas saltadas y del agente; --todo las incluye", () => {
  const p = proyecto();
  escribir(p, "clon/node_modules/x/index.js", "habitrek\n");
  escribir(p, "clon/.next/a.js", "habitrek\n");
  escribir(p, "clon/package-lock.json", '{"name":"habitrek"}\n');
  escribir(p, "clon/trabajo/notas.md", "Comparado con Habitrek\n");
  assert.equal(correr(p).codigo, 0);
  assert.equal(correr(p, ["--todo"]).codigo, 1);
});

test("permitidos con motivo valen; sin motivo no, y avisa", () => {
  const p = proyecto({ ...MARCA, permitidos: [{ ruta: "src/comparacion.md", motivo: "comparación honesta en la página" }, { ruta: "src/otra.md" }] });
  escribir(p, "clon/src/comparacion.md", "Tilde frente a Habitrek\n");
  escribir(p, "clon/src/otra.md", "Habitrek\n");
  const r = correr(p);
  assert.equal(r.codigo, 1);
  assert.deepEqual(r.j.hallazgos.filter((h) => h.gravedad === "error").map((h) => h.archivo), ["src/otra.md"]);
  assert.ok(r.j.hallazgos.some((h) => h.tipo === "config" && /sin motivo/.test(h.detalle)));
});

test("entradas [FALTA…] se ignoran y --archivos revisa solo esos", () => {
  const p = proyecto();
  escribir(p, "clon/a.ts", "const FALTA = 'segundo nombre';\n");
  escribir(p, "clon/b.ts", "fetch('https://api.habitrek.example/v1')\n");
  assert.equal(correr(p, ["--archivos", path.join(p, "clon/a.ts")]).codigo, 0);
  const r = correr(p, ["--archivos", path.join(p, "clon/b.ts")]);
  assert.deepEqual([...new Set(r.j.hallazgos.map((h) => h.tipo))].sort(), ["dominios", "nombres"]);
});

test("--revisar-marca: nombre propio que contiene al original y .gitignore sin referencia", () => {
  const p = proyecto({ ...MARCA, propia: { nombre: "Habitrek Plus", dominios: ["app.habitrek.example"] } });
  const r = correr(p, ["--revisar-marca"]);
  assert.equal(r.codigo, 1);
  // nombre que contiene al original + subdominio de la original + etiqueta del dominio con el nombre
  assert.equal(r.j.hallazgos.filter((h) => h.gravedad === "error").length, 3);
  assert.ok(r.j.hallazgos.some((h) => /gitignore/.test(h.detalle)));
  const ok = proyecto();
  escribir(ok, ".gitignore", "trabajo/expediente/referencia/\n");
  assert.equal(correr(ok, ["--revisar-marca"]).codigo, 0);
});

test("--revisar-marca: «provisional» no es nombre; parecidos de letras o sonido y dominios propios que imitan", () => {
  const base = { ...MARCA, evitar: { ...MARCA.evitar, nombres: ["Habitrek"], dominios: ["habitrek.example"] } };
  const errores = (marca, extra = []) => {
    const p = proyecto(marca);
    escribir(p, ".gitignore", "trabajo/expediente/referencia/\n");
    const r = correr(p, ["--revisar-marca", ...extra]);
    return { codigo: r.codigo, e: r.j.hallazgos.filter((h) => h.gravedad === "error").map((h) => h.detalle) };
  };
  for (const nombre of ["provisional", "(provisional)", "Provisional 2", "por definir", "Pendiente", "(sin nombre)", "(supuesto)", "Por decidir"]) {
    const r = errores({ ...base, propia: { nombre, dominios: ["tilde.example"] } });
    assert.equal(r.codigo, 1, nombre);
    assert.ok(r.e.some((d) => /relleno/.test(d)), nombre);
  }
  for (const nombre of ["Habitrec", "Abitrek"]) assert.equal(errores({ ...base, propia: { nombre, dominios: ["tilde.example"] } }).codigo, 1, nombre);
  for (const d of ["habitrek.app", "mi-habitrek.app", "habitrec.io"]) assert.equal(errores({ ...base, propia: { nombre: "Tilde", dominios: [d] } }).codigo, 1, d);
  assert.equal(errores({ ...base, propia: { nombre: "Tilde", dominios: ["tilde.example"] } }).codigo, 0);
});

test("--revisar-marca --produccion exige dominio propio y colores de la original (o la declaración sin color)", () => {
  const p = proyecto({ ...MARCA, propia: { nombre: "Tilde", dominios: [] }, evitar: { ...MARCA.evitar, colores: [] } });
  escribir(p, ".gitignore", "trabajo/expediente/referencia/\n");
  assert.equal(correr(p, ["--revisar-marca"]).codigo, 0);
  const r = correr(p, ["--revisar-marca", "--produccion"]);
  assert.equal(r.codigo, 1);
  assert.equal(r.j.hallazgos.filter((h) => h.gravedad === "error").length, 2);
  const q = proyecto({ ...MARCA, evitar: { ...MARCA.evitar, colores: [], sin_color_de_marca: true } });
  escribir(q, ".gitignore", "trabajo/expediente/referencia/\n");
  assert.equal(correr(q, ["--revisar-marca", "--produccion"]).codigo, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--produccion"]).status, 2);
});

test("con evitar.colores y evitar.fuentes vacíos el barrido lo avisa en vez de decir «limpio» a secas", () => {
  const p = proyecto({ ...MARCA, evitar: { ...MARCA.evitar, colores: [], fuentes: [] } });
  escribir(p, "clon/src/a.ts", "export const x = 1;\n");
  const r = correr(p);
  assert.equal(r.codigo, 0);
  assert.ok(r.j.hallazgos.some((h) => h.tipo === "config" && /colores/.test(h.detalle)));
  assert.ok(r.j.hallazgos.some((h) => h.tipo === "config" && /fuentes/.test(h.detalle)));
  const t = spawnSync(process.execPath, [SCRIPT, "--app", path.join(p, "clon"), "--expediente", path.join(p, "trabajo/expediente")], { encoding: "utf8" });
  assert.match(t.stdout, /Limpio en lo que se pudo revisar/);
});

test("--help 0; tipo desconocido 2; sin marca.json 2", () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--help"]).status, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--solo", "olores"]).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--expediente", os.tmpdir() + "/no-existe-xyz"]).status, 2);
});

test("el nombre pegado en minúsculas a otra palabra: error en el nombre del paquete, aviso en lo demás", () => {
  const p = proyecto();
  escribir(p, "clon/package.json", '{\n  "name": "habitrekclone",\n  "private": true\n}\n');
  escribir(p, "clon/src/api.ts", 'export const base = "/habitrekapi";\n');
  fs.mkdirSync(path.join(p, "clon", "clonhabitrek"), { recursive: true });
  const { codigo, j } = correr(p);
  assert.equal(codigo, 1);
  const de = (archivo) => j.hallazgos.filter((h) => h.tipo === "nombres" && h.archivo === archivo);
  assert.deepEqual(de("package.json").map((h) => [h.linea, h.gravedad]), [[2, "error"]]);
  assert.deepEqual(de("src/api.ts").map((h) => h.gravedad), ["aviso"]);
  assert.deepEqual(de("clonhabitrek").map((h) => h.gravedad), ["aviso"]);
  // Nombres cortos o palabras corrientes no se buscan como subcadena: «canvas» no es Canva, «squares» no es Square.
  const corto = proyecto({ ...MARCA, evitar: { ...MARCA.evitar, nombres: ["Canva", "Square"] } });
  escribir(corto, "clon/src/a.ts", "const canvasSquares = 1;\n");
  assert.equal(correr(corto).j.hallazgos.filter((h) => h.tipo === "nombres").length, 0);
});
