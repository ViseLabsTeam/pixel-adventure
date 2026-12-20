import { test, expect } from "@playwright/test";
import { createTable } from "./campaign";

test("el mago reproduce W al subir y S al bajar tras el D6", async ({
  browser,
  baseURL,
}) => {
  const hostContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const mageContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const allyContext = await browser.newContext();
  const host = await hostContext.newPage();
  const mage = await mageContext.newPage();
  const ally = await allyContext.newPage();
  const errors: string[] = [];
  for (const page of [host, mage, ally])
    page.on("pageerror", (error) => errors.push(error.message));
  try {
    await host.goto(baseURL!);
    const code = await createTable(host, "turns");
    for (const [page, name, classIndex] of [
      [mage, "Mago Uno", 2],
      [ally, "Aliado Dos", 0],
    ] as const) {
      await page.goto(`${baseURL}/#/join/${code}`);
      await page.getByLabel("Nombre del viajero").fill(name);
      await page.getByRole("radio").nth(classIndex).click();
      await page.getByRole("button", { name: "Sentarme a la mesa" }).click();
      await expect(
        page.getByText(`${name}, tu lugar está reservado.`),
      ).toBeVisible();
    }
    await host.getByRole("button", { name: "Comenzar la aventura" }).click();
    const board = host.locator(".game-canvas");
    await expect(board).toHaveAttribute("aria-label", /Mago Uno: casilla 1,3/);
    const roll = mage.getByRole("button", { name: "Tirar movimiento D6" });
    await expect(roll).toBeEnabled();
    await roll.click();
    await expect(
      mage.locator('.dice-presentation img[src*="D6.gif"]'),
    ).toBeVisible();
    await expect(
      mage.getByRole("button", { name: "Mover arriba" }),
    ).toBeDisabled();
    await mage.screenshot({
      path: "artifacts/dice-roll-mobile.png",
      fullPage: true,
    });
    await expect(
      mage.getByRole("button", { name: "Mover arriba" }),
    ).toBeEnabled();
    await expect(board).toHaveAttribute("data-board-status", "ready");
    await expect(board.locator("canvas")).toBeVisible();

    const end = mage.getByRole("button", { name: "Finalizar turno" });
    for (const [direction, y, clip] of [
      ["arriba", 2, "up"],
      ["abajo", 3, "down"],
    ] as const) {
      const move = mage.getByRole("button", { name: "Mover " + direction });
      await expect(move).toBeEnabled();
      const started = Date.now();
      // El bloqueo del control empieza antes de que la mesa dibuje el paso.
      await Promise.all([
        expect(end).toBeDisabled(),
        expect(
          mage.getByRole("button", { name: "Mover abajo" }),
        ).toBeDisabled(),
        move.click(),
        expect(board).toHaveAttribute(
          "aria-label",
          new RegExp("Mago Uno: casilla 1," + y),
        ),
      ]);
      await board.screenshot({ path: "artifacts/mage-walk-" + clip + ".png" });
      await expect(end).toBeEnabled();
      expect(Date.now() - started).toBeGreaterThanOrEqual(2000);
    }
    expect(errors).toEqual([]);
  } finally {
    await hostContext.close();
    await mageContext.close();
    await allyContext.close();
  }
});
