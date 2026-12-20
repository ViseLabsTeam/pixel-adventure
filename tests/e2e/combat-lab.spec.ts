import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("laboratorio individual, resultados, comparación y reinicio sin abrir una campaña", async ({
  page,
}) => {
  test.setTimeout(90000);
  const unexpected: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && !path.startsWith("/api/lab"))
      unexpected.push(path);
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await page.getByRole("link", { name: "Laboratorio de combate" }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Duelo")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "artifacts/lab-setup.png", fullPage: true });
  await button("Guardia real").click();
  await expect(page.locator(".ls-grid")).toBeVisible();
  await button("Duelo").click();
  await button("Agregar Mago").click();
  await expect(button("Editar Mago")).toBeVisible();
  await button("Duelo").click();
  await button("Iniciar combate").click();
  await page.getByText("Confirmar posiciones", { exact: false }).click();
  await expect(page.getByLabel("Acción de Guerrero")).toHaveValue("basic");
  await expect(page.locator(".lab-focus")).toContainText("20/20 PV");
  await page.screenshot({ path: "artifacts/lab-attack.png", fullPage: true });
  await page.getByText("Resolver ronda", { exact: false }).click();
  const rows = page.locator(".lab-results tbody tr");
  await expect(rows.first()).toBeVisible();
  const hit = rows.filter({ hasText: /Guerrero Básico/ }).first();
  await expect(hit.locator("td").nth(4)).toHaveText("10");
  await expect(hit.locator("td").nth(5)).toHaveText("3");
  const first = Number(await hit.locator("td").last().innerText());
  expect(first).toBeGreaterThan(0);
  const file = page.waitForEvent("download");
  await button("Descargar CSV").click();
  const csv = await readFile(await (await file).path(), "utf8");
  expect(csv).toContain("Pérdida real");
  expect(csv).toContain("Guerrero");
  await button("Volver un paso").click();
  await page.getByLabel("Acción de Guerrero").selectOption("special");
  await page.getByText("Resolver ronda", { exact: false }).click();
  await expect(page.locator(".lab-compare")).toContainText(
    "Infligido " + first + " →",
  );
  await expect(page.locator(".lab-results")).toContainText("Especial");
  await page
    .locator(".lab-results")
    .screenshot({ path: "artifacts/lab-results.png" });
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 750 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await button("Reiniciar").click();
  await expect(
    page.getByText("Confirmar posiciones", { exact: false }),
  ).toBeVisible();
  await expect(rows).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".ls-heroes [aria-pressed=true]")).toHaveCount(1);
  expect(unexpected).toEqual([]);
});
