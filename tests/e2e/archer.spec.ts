import { test, expect } from "@playwright/test";
import { createTable } from "./campaign";

test("cuatro clases únicas y tablero que llena su contenedor", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const host = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await host.goto(baseURL!);
  // El árbol se consulta en la ficha de personaje de la sala por turnos.
  const code = await createTable(host, "turns");
  const players = [];
  for (const [index, name] of ["Ada", "Bruno", "Cira", "Dara"].entries()) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    players.push(page);
    await page.goto(`${baseURL}/#/join/${code}`);
    await page.getByRole("radio").nth(index).click();
    await page.getByLabel("Nombre del viajero").fill(name);
    await page.getByRole("button", { name: "Sentarme a la mesa" }).click();
    await expect(
      page.getByText(`${name}, tu lugar está reservado.`),
    ).toBeVisible();
  }
  await expect(host.getByRole("heading", { name: "Dara" })).toBeVisible();
  await host.getByRole("button", { name: "Comenzar la aventura" }).click();
  await expect(host.locator('[data-board-status="ready"]')).toBeVisible({
    timeout: 45000,
  });
  await expect(players[3].locator(".hero-identity .eyebrow")).toHaveText(
    "Arquera",
  );
  await expect(host.locator('[data-hero="archer"] h2')).toHaveText("Dara");
  await players[3]
    .getByRole("button", { name: /Árbol de talentos · Nivel 1 · 0\/50 XP/ })
    .click();
  const talents = players[3].getByRole("dialog", { name: "Árbol de talentos" });
  await expect(talents.locator(".talent-paths button")).toHaveCount(6);
  await talents.getByRole("button", { name: /Punta de acero/ }).click();
  await expect(
    talents.getByRole("button", { name: /Confirmar/ }),
  ).toBeDisabled();
  await talents.getByRole("button", { name: "Cerrar talentos" }).click();
  await expect(players[3].getByText("Enfoque")).toBeVisible();
  const fillsPanel = await host.locator(".board-panel").evaluate((panel) => {
    const canvas = panel.querySelector("canvas");
    if (!canvas) return false;
    const bounds = panel.getBoundingClientRect();
    const image = canvas.getBoundingClientRect();
    return (
      Math.abs(bounds.width - image.width) <= 1 &&
      Math.abs(bounds.height - image.height) <= 1
    );
  });
  expect(fillsPanel).toBe(true);
  await Promise.all([host, ...players].map((page) => page.close()));
});
