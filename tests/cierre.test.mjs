// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// cierre.mjs (skill construir): capturas PNG generadas aquí con node:zlib, ancho equivocado, matriz en «falta»,
// colores sueltos y «color-permitido», relleno, barrido hermano de mentira (presente, ausente y con hallazgos),
// contador de vueltas en el historial y códigos de salida.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { anchoPng, esArchivoDeTema } from "../skills/construir/scripts/cierre.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "construir", "scripts", "cierre.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};

// PNG mínimo y válido (escala de grises, 1 fila por alto), hecho a mano para no depender de nada.
const TABLA = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(cuerpo));
  return Buffer.concat([largo, cuerpo, c]);
}
function png(ancho, alto = 4) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  const filas = Buffer.alloc((ancho + 1) * alto, 0xff);
  for (let y = 0; y < alto; y++) filas[y * (ancho + 1)] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo("IHDR", ihdr),
    trozo("IDAT", zlib.deflateSync(filas)),
    trozo("IEND", Buffer.alloc(0)),
  ]);
}

const escribir = (base, rel, contenido) => {
  const r = path.join(base, rel);
  fs.mkdirSync(path.dirname(r), { recursive: true });
  fs.writeFileSync(r, contenido);
};

const FUNCIONES = `id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota
F-001,Lista de hábitos,habitos,vital,si,funciona,P-02,,FU-01,original,
F-002,Marcar el día,habitos,vital,si,maqueta,P-02 P-03,,FU-01,original,
F-003,Retos,social,fuera,si,falta,P-02,,FU-01,original,necesita-multitud: sin comunidad
F-004,Nuevo hábito,habitos,vital,si,falta,P-03,,FU-02,original,
`;
const PANTALLA = `import "./tokens.css";
export function ListaHabitos({ habitos }) {
  return <ul className="lista">{habitos.map((h) => <li key={h.id}>{h.nombre}</li>)}</ul>;
}
`;

// Barrido de mentira: sale 1 si algún archivo revisado trae «Habitrek», 0 si no.
const BARRIDO_FALSO = `import fs from "node:fs";
const i = process.argv.indexOf("--archivos");
const archivos = i > -1 ? process.argv[i + 1].split(",") : [];
const hallazgos = archivos.filter((a) => fs.readFileSync(a, "utf8").includes("Habitrek")).map((a) => ({ archivo: a, tipo: "nombre" }));
console.log(JSON.stringify({ errores: hallazgos }));
process.exit(hallazgos.length ? 1 : 0);
`;

function proyecto({ capturas = true, movil = 375, escritorio = 1280 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cierre-"));
  const exp = "trabajo/expediente";
  escribir(dir, `${exp}/funciones.csv`, FUNCIONES);
  escribir(dir, `${exp}/ruta.json`, JSON.stringify({ version: 1, carpeta_app: "clon" }));
  if (capturas) {
    escribir(dir, `${exp}/capturas-clon/P-02-movil.png`, png(movil));
    escribir(dir, `${exp}/capturas-clon/P-02-escritorio.png`, png(escritorio));
  }
  escribir(dir, "clon/src/ListaHabitos.tsx", PANTALLA);
  escribir(dir, "clon/src/tokens.css", ":root { --color-acento: #C2410C; }\n");
  escribir(dir, "memoria/bitacora.md", "- 2026-12-12 · P-02 lista de hábitos\n");
  const hermanos = path.join(dir, "_skills");
  escribir(hermanos, "marca-propia/scripts/barrido.mjs", BARRIDO_FALSO);
  return { dir, hermanos };
}

test("--help 0; sin --pantalla, id raro o bandera rara: 2", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--pantalla", "pantalla-2"]).codigo, 2);
  assert.equal(correr(["--pantalla", "P-02", "--rapido"]).codigo, 2);
});

test("el ancho del PNG se lee de su cabecera; los archivos de tokens no cuentan como colores sueltos", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "png-"));
  fs.writeFileSync(path.join(dir, "a.png"), png(750));
  fs.writeFileSync(path.join(dir, "b.png"), "no soy png");
  assert.equal(anchoPng(path.join(dir, "a.png")), 750);
  assert.equal(anchoPng(path.join(dir, "b.png")), null);
  assert.ok(esArchivoDeTema("src/tokens.css"));
  assert.ok(esArchivoDeTema("tailwind.config.ts"));
  assert.ok(!esArchivoDeTema("src/Boton.tsx"));
});

test("pantalla limpia pasa; la vuelta fallida se cuenta y queda en el historial", () => {
  const { dir, hermanos } = proyecto({ capturas: false });
  const fallo = correr(["--pantalla", "P-02", "--hermanos", hermanos], dir);
  assert.equal(fallo.codigo, 1);
  assert.match(fallo.salida, /falta la captura capturas-clon\/P-02-movil\.png/);
  escribir(dir, "trabajo/expediente/capturas-clon/P-02-movil.png", png(375));
  escribir(dir, "trabajo/expediente/capturas-clon/P-02-escritorio.png", png(2560));
  const r = correr(["--pantalla", "P-02", "--hermanos", hermanos, "--json"], dir);
  assert.equal(r.codigo, 0, r.salida);
  assert.equal(JSON.parse(r.salida).vueltas, 1);
  const hist = fs.readFileSync(path.join(dir, "trabajo/expediente/paridad/historial.csv"), "utf8").trim().split("\n");
  assert.equal(hist[0], "fecha,tipo,id,medida,valor,fuente");
  assert.match(hist[1], /^\d{4}-\d{2}-\d{2},pantalla,P-02,vueltas,1,cierre\.mjs$/);
});

test("captura con el ancho equivocado no pasa", () => {
  const { dir, hermanos } = proyecto({ movil: 390 });
  const r = correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar"], dir);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /mide 390 px de ancho; debe ser 375 o 750/);
});

test("una función de la pantalla en «falta» no pasa (las «fuera» no cuentan)", () => {
  const { dir, hermanos } = proyecto();
  escribir(dir, "trabajo/expediente/capturas-clon/P-03-movil.png", png(375));
  escribir(dir, "trabajo/expediente/capturas-clon/P-03-escritorio.png", png(1280));
  const r = correr(["--pantalla", "P-03", "--hermanos", hermanos, "--sin-anotar", "--json"], dir);
  const j = JSON.parse(r.salida);
  assert.equal(r.codigo, 1);
  assert.ok(j.errores.some((e) => /F-004/.test(e)));
  assert.ok(!j.errores.some((e) => /F-003/.test(e)));
  assert.ok(j.avisos.some((a) => /no nombra P-03/.test(a)));
});

test("color suelto detectado; «color-permitido» respetado", () => {
  const { dir, hermanos } = proyecto();
  escribir(dir, "clon/src/Tarjeta.tsx", 'export const t = { fondo: "#2F6BFF" };\nconst borde = "rgb(0 0 0)";\n');
  const r = correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar", "--json"], dir);
  const j = JSON.parse(r.salida);
  assert.equal(r.codigo, 1);
  assert.ok(j.errores.some((e) => /«#2F6BFF» en src\/Tarjeta\.tsx:1/.test(e)));
  assert.ok(j.errores.some((e) => /«rgb\(» en src\/Tarjeta\.tsx:2/.test(e)));
  escribir(dir, "clon/src/Tarjeta.tsx", 'const sombra = "rgb(0 0 0 / 0.1)"; // color-permitido: sombra del sistema\n');
  assert.equal(correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar"], dir).codigo, 0);
});

test("texto de relleno detectado; «todo» en español no es relleno", () => {
  const { dir, hermanos } = proyecto();
  const marcador = "TO" + "DO";
  escribir(dir, "clon/src/Vacia.tsx", `// ${marcador}: cambiar\nexport const t = "Texto de ejemplo";\nexport const u = "Marca todo el día";\n`);
  const j = JSON.parse(correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar", "--json"], dir).salida);
  assert.ok(j.errores.some((e) => new RegExp(`«${marcador}» en src/Vacia\\.tsx:1`).test(e)));
  assert.ok(j.errores.some((e) => /«Texto de ejemplo» en src\/Vacia\.tsx:2/.test(e)));
  assert.ok(!j.errores.some((e) => /Vacia\.tsx:3/.test(e)));
});

test("barrido hermano: con hallazgos es error, ausente es aviso", () => {
  const { dir, hermanos } = proyecto();
  escribir(dir, "clon/src/Titulo.tsx", "export const titulo = 'Habitrek';\n");
  const r = correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar", "--archivos", "src/Titulo.tsx"], dir);
  assert.equal(r.codigo, 1);
  assert.match(r.salida, /restos de la original/);
  const vacio = fs.mkdtempSync(path.join(os.tmpdir(), "sin-hermanos-"));
  const r2 = correr(["--pantalla", "P-02", "--hermanos", vacio, "--sin-anotar", "--json", "--archivos", "src/ListaHabitos.tsx"], dir);
  assert.equal(r2.codigo, 0, r2.salida);
  assert.ok(JSON.parse(r2.salida).avisos.some((a) => /falta la skill marca-propia/.test(a)));
});

test("--sin-anotar no escribe contador ni historial", () => {
  const { dir, hermanos } = proyecto();
  assert.equal(correr(["--pantalla", "P-02", "--hermanos", hermanos, "--sin-anotar"], dir).codigo, 0);
  assert.ok(!fs.existsSync(path.join(dir, "trabajo/expediente/paridad/historial.csv")));
  assert.ok(!fs.existsSync(path.join(dir, "trabajo/expediente/capturas-clon/.cierre.json")));
});
