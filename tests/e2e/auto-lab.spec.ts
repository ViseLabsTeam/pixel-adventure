import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("simulación A/B, comparación, CSV y cancelación desde el laboratorio", async ({
  page,
}) => {
  test.setTimeout(130000);
  page.setDefaultTimeout(15000);
  await page.setViewportSize({ width: 1366, height: 940 });
  await page.goto("/laboratorio");
  let batches = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/lab/simulate")) batches++;
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Duelo");
  await click("Simular combates");
  await click("Comparar con B");
  await page.getByLabel("Daño % B1").fill("10");
  await click("Iniciar simulación");
  const progress = page.locator(".auto-run [role=status]");
  await expect(progress).toContainText("Simulación terminada", {
    timeout: 60000,
  });
  await expect(progress).toContainText("100 / 100");
  await expect(page.locator(".auto-outcome")).toHaveCount(2);
  const downloaded = page.waitForEvent("download");
  await click("Descargar CSV");
  const csv = await readFile(await (await downloaded).path(), "utf8");
  expect(csv.trim().split("\r\n")).toHaveLength(3);
  expect(csv).toContain("Guerrero");
  await page.screenshot({ path: "artifacts/auto-duel.png", fullPage: true });
  await page.getByLabel("Clase B1").selectOption("mage");
  await expect(page.locator(".auto-warn")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Combates por equipo", exact: true })
    .selectOption("1000");
  await click("Iniciar simulación");
  await expect(progress).toContainText("Simulando");
  await click("Cancelar");
  await expect(progress).toContainText("cancelada");
  expect(batches).toBe(2);
  await click("Volver al escenario");
  await click("Emboscada");
  await click("Simular combates");
  await click("Comparar con B");
  await page.getByLabel("Clase B1").selectOption("warrior");
  await page
    .getByRole("combobox", { name: "Combates por equipo", exact: true })
    .selectOption("10");
  await click("Iniciar simulación");
  await expect(progress).toContainText("Simulación terminada", {
    timeout: 45000,
  });
  await expect(page.locator(".auto-hero-result")).toHaveCount(6);
  expect(batches).toBe(3);
  await page.screenshot({ path: "artifacts/auto-lab.png", fullPage: true });
  for (const width of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
