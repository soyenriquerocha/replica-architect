// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// pruebas.mjs (skill pruebas): el plan es determinista y respeta la proporción por nivel, no pisa resultados,
// «arreglado» sin prueba falla, la compuerta de «bloquea» (y de «grave» con --sin-graves), el historial y el resumen.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leerRecorridos, casosDe, armarPlan, leerCatalogo, revisarFallos, resumir, leerCsv } from "../skills/pruebas/scripts/pruebas.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "pruebas", "scripts", "pruebas.mjs");
const correr = (args, cwd) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { codigo: r.status, salida: r.stdout + r.stderr };
};

const MAPA = `# Mapa de Habitrek
### P-02 Lista de hábitos
### R-01 Crear un hábito
- Nivel: vital
- Etiquetas: formulario, lista
P-02 → P-03 → P-02
### R-02 Pagar el plan pro
- Nivel: esperada
- Etiquetas: cobro, sesion
### R-03 Cambiar el tema
- Nivel: detalle
### R-04 Retos con amigos
- Nivel: fuera
### E-01 Hábito
- Nivel: vital
`;
const CAB_FALLOS = "id,gravedad,recorrido,caso,pasos,esperado,visto,estado,prueba,fecha";

function proyecto({ mapa = MAPA, fallos = null } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pruebas-"));
  const exp = path.join(dir, "trabajo", "expediente");
  fs.mkdirSync(path.join(exp, "pruebas"), { recursive: true });
  if (mapa != null) fs.writeFileSync(path.join(exp, "mapa.md"), mapa);
  if (fallos != null) fs.writeFileSync(path.join(exp, "pruebas", "fallos.csv"), fallos);
  return { dir, exp };
}

test("el catálogo trae 12 traviesos en 4 familias, 4 de siempre y el negativo de cobro", () => {
  const c = leerCatalogo();
  assert.equal(c.casos.length, 12);
  assert.equal(new Set(c.casos.map((x) => x.familia)).size, 4);
  assert.deepEqual(c.casos.map((x) => x.id), Array.from({ length: 12 }, (_, i) => `t${String(i + 1).padStart(2, "0")}`));
  assert.deepEqual(c.siempre, ["t01", "t04", "t09", "t10"]);
  assert.equal(c.negativos[0].id, "n1");
});

test("leerRecorridos toma nivel y etiquetas solo de las secciones R-", () => {
  const r = leerRecorridos(MAPA);
  assert.deepEqual(r.map((x) => [x.id, x.nivel]), [["R-01", "vital"], ["R-02", "esperada"], ["R-03", "detalle"], ["R-04", "fuera"]]);
  assert.deepEqual(r[0].etiquetas, ["formulario", "lista"]);
});

test("proporción: vital = feliz + todos los que aplican; esperada = feliz + los de siempre que aplican; detalle = feliz; fuera = nada", () => {
  const c = leerCatalogo();
  const [r1, r2, r3, r4] = leerRecorridos(MAPA);
  const ids = (r) => casosDe(r, c).map((x) => x.id.split(".")[1]);
  assert.deepEqual(ids(r1), ["feliz", "t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10", "t11", "t12"]);
  assert.deepEqual(ids(r2), ["feliz", "t04", "t09", "t10"]);
  assert.deepEqual(ids(r3), ["feliz"]);
  assert.deepEqual(ids(r4), []);
  const conCobro = { ...r1, etiquetas: ["cobro"] };
  assert.ok(ids(conCobro).includes("n1"));
});

test("el plan es determinista, no pisa filas con resultado y guarda las filas extra", () => {
  const { dir, exp } = proyecto();
  assert.equal(correr(["plan"], dir).codigo, 0);
  const primero = fs.readFileSync(path.join(exp, "pruebas", "plan.csv"), "utf8");
  assert.equal(correr(["plan"], dir).codigo, 0);
  assert.equal(fs.readFileSync(path.join(exp, "pruebas", "plan.csv"), "utf8"), primero);
  assert.ok(primero.startsWith("id,recorrido,tipo,caso,pasos,esperado,automatizada,resultado,fecha\n"));
  const filas = leerCsv(primero);
  assert.equal(filas.length, 13 + 4 + 1);
  const editadas = filas.map((f) => (f.id === "R-01.t04" ? { ...f, caso: "mi versión", resultado: "falla", fecha: "2026-12-12" } : f));
  editadas.push({ id: "R-01.extra", recorrido: "R-01", tipo: "travieso", caso: "caso mío", pasos: "x", esperado: "y", automatizada: "no", resultado: "", fecha: "" });
  const plan = armarPlan(leerRecorridos(MAPA), leerCatalogo(), editadas);
  assert.equal(plan.find((f) => f.id === "R-01.t04").caso, "mi versión");
  assert.equal(plan[plan.length - 1].id, "R-01.extra");
});

test("plan sin mapa o con un nivel desconocido sale 1", () => {
  const { dir } = proyecto({ mapa: null });
  assert.equal(correr(["plan"], dir).codigo, 1);
  const otro = proyecto({ mapa: "### R-01 Algo\n- Nivel: urgentisimo\n" });
  assert.equal(correr(["plan"], otro.dir).codigo, 1);
});

test("fallos: «arreglado» sin prueba falla; gravedad y estado fuera de catálogo fallan", () => {
  const r = revisarFallos(`${CAB_FALLOS}
X-001,grave,R-01,R-01.t04,toca dos veces guardar,un solo hábito,dos hábitos,arreglado,,2026-12-12
X-002,critico,R-01,R-01.t01,deja vacío,aviso,nada,abierto,,2026-12-12
X-003,molesta,R-01,R-01.t09,375 px,sin barra,barra horizontal,pendiente,,2026-12-12
`);
  assert.ok(r.errores.some((e) => /X-001.*arreglado/.test(e)));
  assert.ok(r.errores.some((e) => /X-002.*gravedad «critico»/.test(e)));
  assert.ok(r.errores.some((e) => /X-003.*estado «pendiente»/.test(e)));
});

test("compuerta: un «bloquea» abierto sale 1; un «grave» abierto solo con --sin-graves; --anotar escribe el historial", () => {
  const conBloquea = `${CAB_FALLOS}\nX-001,bloquea,R-02,R-02.t04,paga dos veces,un cobro,dos cobros,abierto,,2026-12-12\n`;
  const p1 = proyecto({ fallos: conBloquea });
  const r1 = correr(["fallos"], p1.dir);
  assert.equal(r1.codigo, 1);
  assert.match(r1.salida, /hay un «bloquea» abierto/);
  const conGrave = `${CAB_FALLOS}\nX-001,grave,R-01,R-01.t01,deja vacío,aviso,se guarda vacío,abierto,,2026-12-12\nX-002,molesta,R-01,R-01.t09,375,sin barra,barra,por-confirmar,,2026-12-12\n`;
  const p2 = proyecto({ fallos: conGrave });
  assert.equal(correr(["fallos", "--anotar"], p2.dir).codigo, 0);
  assert.equal(correr(["fallos", "--sin-graves"], p2.dir).codigo, 1);
  const hist = fs.readFileSync(path.join(p2.exp, "paridad", "historial.csv"), "utf8").trim().split("\n");
  assert.equal(hist[0], "fecha,tipo,id,medida,valor,fuente");
  assert.match(hist[1], /,fallos,bloquea,abiertos,0,pruebas\.mjs$/);
  assert.match(hist[2], /,fallos,grave,abiertos,1,pruebas\.mjs$/);
  const j = JSON.parse(correr(["fallos", "--json"], p2.dir).salida);
  assert.equal(j.porConfirmar, 1);
});

test("resumen: porcentaje de recorridos vitales con su caso feliz en «pasa»", () => {
  const recorridos = leerRecorridos(MAPA + "### R-05 Ver la racha\n- Nivel: vital\n");
  const r = resumir(recorridos, [{ id: "R-01.feliz", resultado: "pasa" }, { id: "R-05.feliz", resultado: "falla" }]);
  assert.equal(r.vitales, 2);
  assert.equal(r.porcentaje, 50);
  assert.deepEqual(r.faltan, ["R-05"]);
  const { dir } = proyecto();
  assert.equal(correr(["resumen"], dir).codigo, 0);
});

test("CLI: --help 0, sin orden 2, orden rara 2, bandera rara 2, sin fallos.csv 0", () => {
  assert.equal(correr(["--help"]).codigo, 0);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["probar"]).codigo, 2);
  assert.equal(correr(["plan", "--rapido"]).codigo, 2);
  const { dir } = proyecto();
  assert.equal(correr(["fallos"], dir).codigo, 0);
});

test("resumen --exige-todos: sin plan o con un vital sin «pasa» sale 1; todo en «pasa» sale 0", () => {
  const exp = fs.mkdtempSync(path.join(os.tmpdir(), "resumen-"));
  fs.writeFileSync(path.join(exp, "mapa.md"), "### R-01 Marcar el día\n- Nivel: vital\n\n### R-02 Ver racha\n- Nivel: vital\n\n### R-03 Ajustes\n- Nivel: detalle\n");
  const correrR = (...extra) => spawnSync(process.execPath, [SCRIPT, "resumen", "--expediente", exp, ...extra], { encoding: "utf8" });
  assert.equal(correrR().status, 0, "sin --exige-todos solo informa");
  assert.equal(correrR("--exige-todos").status, 1, "sin plan.csv no pasa");
  fs.mkdirSync(path.join(exp, "pruebas"));
  const cab = "id,recorrido,tipo,caso,pasos,esperado,automatizada,resultado,fecha";
  fs.writeFileSync(path.join(exp, "pruebas", "plan.csv"), `${cab}\nR-01.feliz,R-01,feliz,c,p,e,si,pasa,2026-12-12\nR-02.feliz,R-02,feliz,c,p,e,si,,\n`);
  const r = correrR("--exige-todos");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /faltan: R-02/);
  fs.writeFileSync(path.join(exp, "pruebas", "plan.csv"), `${cab}\nR-01.feliz,R-01,feliz,c,p,e,si,pasa,2026-12-12\nR-02.feliz,R-02,feliz,c,p,e,si,pasa,2026-12-12\n`);
  assert.equal(correrR("--exige-todos").status, 0);
});
