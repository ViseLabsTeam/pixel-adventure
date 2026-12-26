import { expect, test, type Page } from "@playwright/test";
import { createTable, joinTable } from "./campaign";

test("las señales son públicas y efímeras y cada orden de apoyo sigue siendo privada", async ({
  browser,
  page: table,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await table.goto("/");
  const code = await createTable(table, "expedition");
  const phones: Page[] = [];
  try {
    for (const [name, hero, width, height] of [
      ["Sol", "Arquera", 390, 844],
      ["Luna", "Mago", 320, 568],
    ] as const) {
      const phone = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
      });
      phones.push(phone);
      await joinTable(phone, baseURL + "/#/join/" + code, name, hero);
    }
    await table.getByRole("button", { name: "Comenzar la aventura" }).click();
    const [sol, luna] = phones;
    await expect(luna.locator(".battle-plan .side-quest")).toContainText(
      "Bajas en una ronda",
    );
    const open = luna.getByRole("button", { name: "Señalar en el mapa" });
    const dialog = luna.getByRole("dialog", { name: "Señalar en el mapa" });
    await open.tap();
    await dialog.getByRole("button", { name: "Peligro" }).tap();
    await luna.screenshot({ path: "artifacts/signals-320.png" });
    await dialog.getByRole("button", { name: /^C5 / }).tap();
    await expect(dialog).not.toBeVisible();
    for (const client of [sol, table, luna]) {
      await expect(client.locator(".signal-notice")).toContainText(
        "Luna · Peligro",
      );
      await expect(client.locator(".signal-notice b")).toHaveText("C5");
    }
    await expect(sol.locator('.plan-cell[data-signal="danger"]')).toHaveCount(
      1,
    );
    await expect(luna.locator(".plan-phase")).toContainText("0/2 listos");
    await expect(sol.locator(".signal-notice")).toHaveCount(0, {
      timeout: 11_000,
    });
    await open.tap();
    await dialog.getByRole("button", { name: "Objetivo" }).tap();
    await dialog.locator('button[data-content="foe"]').first().tap();
    await expect(sol.locator(".signal-notice")).toContainText(
      "Luna · Objetivo",
    );
    await expect(table.locator(".game-canvas")).toHaveAttribute(
      "data-board-status",
      "ready",
    );
    await expect(table.locator(".signal-notice")).toContainText(
      "Luna · Objetivo",
    );
    await table.screenshot({ path: "artifacts/signals-table.png" });
    await Promise.all(phones.map((p) => p.locator(".plan-commit").tap()));
    await expect(sol.locator('[data-plan-step="attack"]')).toBeVisible();
    await expect(sol.locator(".signal-notice")).toHaveCount(0);
    await luna.getByRole("button", { name: "Apoyar" }).tap();
    await luna.getByRole("button", { name: /^Proteger/ }).tap();
    await luna.screenshot({ path: "artifacts/assist-320.png" });
    await luna.getByRole("button", { name: "Proteger a Sol" }).tap();
    await expect(sol.locator(".plan-phase")).toContainText("1/2 listos");
    await expect(sol.getByText("Proteger a Sol")).toHaveCount(0);
    await sol.getByRole("button", { name: "Apoyar" }).tap();
    await sol.getByRole("button", { name: /^Impulsar/ }).tap();
    await sol.getByRole("button", { name: "Impulsar a Luna" }).tap();
    await expect(luna.locator('[data-plan-step="position"]')).toBeVisible({
      timeout: 60_000,
    });
    for (const phone of phones) {
      expect(
        await phone.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  } finally {
    await Promise.all(phones.map((p) => p.close()));
  }
});
