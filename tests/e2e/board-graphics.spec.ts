import { expect, test } from "@playwright/test";
import { createTable } from "./campaign";

test("el tablero carga los personajes y las capas del mapa", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const host = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const failedAssets: string[] = [];
  const absentHeroAssets: string[] = [];
  const loaded = new Set<string>();
  host.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      /^\/assets\/(mago|arquera|druida|bardo|nigromante)\/generated\//.test(
        path,
      ) &&
      !path.endsWith("/portrait.png") &&
      !path.endsWith("/idle-portrait.webp")
    )
      absentHeroAssets.push(path);
  });
  host.on("response", (response) => {
    if (response.ok()) loaded.add(new URL(response.url()).pathname);
    if (response.status() >= 400 && response.url().includes("/assets/"))
      failedAssets.push(`${response.status()} ${response.url()}`);
  });
  await host.goto(baseURL!);
  const code = await createTable(host, "courtyard");
  const phones = [];
  for (const [index, name] of ["Ada", "Bruno"].entries()) {
    const phone = await browser.newPage();
    phones.push(phone);
    await phone.goto(`${baseURL}/#/join/${code}`);
    await phone.getByRole("radio").nth(index).click();
    await phone.getByLabel("Nombre del viajero").fill(name);
    await phone.getByRole("button", { name: "Sentarme a la mesa" }).click();
  }
  await host.getByRole("button", { name: "Comenzar la aventura" }).click();
  const board = host.locator(".game-canvas");
  await expect(board).toHaveAttribute("data-board-status", "ready", {
    timeout: 45_000,
  });
  await expect(board.locator("canvas")).toBeVisible();
  await expect(board).toHaveAttribute("aria-label", /Ada: casilla 9,-18/);
  await expect(board).toHaveAttribute("aria-label", /Bruno: casilla 12,-18/);
  for (const asset of [
    "mapas/generated/courtyard.webp",
    "paladin/generated/animations.json",
    "paladin/generated/idle.png",
    "guerrero/generated/animations.json",
    "guerrero/generated/idle.png",
  ])
    expect(loaded).toContain("/assets/" + asset);
  expect(failedAssets).toEqual([]);
  expect(absentHeroAssets).toEqual([]);
  await host.screenshot({ path: "artifacts/board-graphics.png" });
  await Promise.all(phones.map((phone) => phone.close()));
  await host.close();
});
