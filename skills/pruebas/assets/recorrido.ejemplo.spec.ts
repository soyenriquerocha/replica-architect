// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// Ejemplo de recorrido automatizado para «Tilde» (R-01 Crear un hábito). Va dentro de la app de la persona, en
// e2e/, y corre con el Playwright que ella instaló en su proyecto. Apunta solo a la compu: la dirección base sale de
// playwright.config.ts (http://localhost:3000). Nunca a la app original.
// Revisión automática de accesibilidad (paquete abierto que se instala en la app junto a Playwright).
import AxeBuilder from "@axe-core/playwright";
// El corredor de pruebas.
import { test, expect, type Page } from "@playwright/test";

// Vigía de la corrida: junta los errores de consola y las respuestas 500 que aparezcan en cualquier momento.
function vigilar(page: Page) {
  const problemas: string[] = [];
  page.on("console", (mensaje) => {
    if (mensaje.type() === "error") problemas.push(`consola: ${mensaje.text()}`);
  });
  page.on("pageerror", (error) => problemas.push(`página: ${error.message}`));
  page.on("response", (respuesta) => {
    if (respuesta.status() >= 500) problemas.push(`servidor ${respuesta.status()}: ${respuesta.url()}`);
  });
  return problemas;
}

async function revisarAccesibilidad(page: Page) {
  const resultado = await new AxeBuilder({ page }).analyze();
  const graves = resultado.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(graves.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test.describe("R-01 Crear un hábito", () => {
  test("R-01.feliz: crea un hábito y aparece en la lista", async ({ page }) => {
    const problemas = vigilar(page);
    await page.goto("/habitos");
    await revisarAccesibilidad(page);

    await page.getByRole("button", { name: "Nuevo hábito" }).click();
    await page.getByLabel("Nombre del hábito").fill("Leer veinte minutos antes de dormir");
    await page.getByRole("checkbox", { name: "Lunes" }).check();
    await page.getByRole("button", { name: "Guardar hábito" }).click();

    await expect(page.getByRole("listitem").filter({ hasText: "Leer veinte minutos" })).toBeVisible();
    await revisarAccesibilidad(page);
    expect(problemas).toEqual([]);
  });

  test("R-01.t04: tocar dos veces guardar crea un solo hábito", async ({ page }) => {
    const problemas = vigilar(page);
    await page.goto("/habitos/nuevo");
    await page.getByLabel("Nombre del hábito").fill("Tomar agua al despertar");
    const guardar = page.getByRole("button", { name: "Guardar hábito" });
    await guardar.dblclick();

    await page.goto("/habitos");
    await expect(page.getByRole("listitem").filter({ hasText: "Tomar agua al despertar" })).toHaveCount(1);
    expect(problemas).toEqual([]);
  });

  test("R-01.t01: sin nombre no se guarda y el campo dice qué falta", async ({ page }) => {
    await page.goto("/habitos/nuevo");
    await page.getByRole("button", { name: "Guardar hábito" }).click();
    const campo = page.getByLabel("Nombre del hábito");
    await expect(campo).toBeFocused();
    await expect(campo).toHaveAttribute("aria-invalid", "true");
  });

  test("R-01.t09: a 375 px no hay barra horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/habitos");
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra).toBeLessThanOrEqual(0);
  });
});
