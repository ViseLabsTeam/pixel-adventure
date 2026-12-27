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
    await expect(luna.locator(".plan-receipt")).toHaveText("Proteger a Sol");
    await expect(table.getByText("Proteger a Sol")).toHaveCount(0);
    await expect(table.locator(".round-summary")).toHaveCount(0);
    await expect(sol.getByText("Proteger a Sol")).toHaveCount(0);
    await sol.getByRole("button", { name: "Apoyar" }).tap();
    await sol.getByRole("button", { name: /^Impulsar/ }).tap();
    await sol.getByRole("button", { name: "Impulsar a Luna" }).tap();
    await expect(luna.locator('[data-plan-step="position"]')).toBeVisible({
      timeout: 60_000,
    });
    const summary = table.getByRole("button", {
      name: "Ver resumen de ronda 1",
    });
    await expect(summary).toBeVisible();
    await expect(luna.locator(".round-summary")).toHaveCount(0);
    await expect(summary).toContainText("Apoyos");
    await open.tap();
    await dialog.locator('button[data-content="foe"]').first().tap();
    const signal = table.locator(".signal-notice");
    await expect(signal).toBeVisible();
    const card = (await summary.boundingBox())!;
    expect((await signal.boundingBox())!.x).toBeGreaterThan(
      card.x + card.width,
    );
    await table.screenshot({ path: "artifacts/round-table.png" });
    await summary.click();
    const ledger = table.getByRole("table", {
      name: "Resultados de la ronda 1",
    });
    await expect(ledger.locator("tbody tr")).toHaveCount(2);
    await expect(ledger.locator("tfoot td").last()).toHaveText("2");
    await table.screenshot({ path: "artifacts/round-detail.png" });
    await table.keyboard.press("Escape");
    await expect(ledger).not.toBeVisible();
    await summary.click();
    await Promise.all(phones.map((p) => p.locator(".plan-commit").tap()));
    await expect(ledger).not.toBeVisible();
    await expect(sol.locator('[data-plan-step="attack"]')).toBeVisible();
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

test("el aviso identifica al ausente y anticipa el vencimiento solo a quien falta", async ({
  browser,
  page: table,
  baseURL,
}) => {
  test.setTimeout(100_000);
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
    await sol.locator(".plan-commit").tap();
    await expect(sol.locator(".plan-receipt")).toHaveText("Destino B4");
    await luna.goto("about:blank");
    const resume = table.getByRole("button", { name: "Reanudar partida" });
    await expect(resume).toBeVisible();
    await expect(table.locator(".table-plan-notice")).toHaveCount(0);
    await resume.click();
    const offline = table.locator('.table-plan-notice[data-notice="offline"]');
    await expect(offline).toContainText("J2 Luna");
    await luna.goto(baseURL + "/#/session");
    await expect(offline).toHaveCount(0);
    await expect(luna.locator("#plan-preview")).toContainText("C5");
    await expect(
      luna.locator('.plan-notice[data-notice="time"]'),
    ).toContainText("te quedás en C5", { timeout: 18_000 });
    await expect(
      table.locator('.table-plan-notice[data-notice="time"]'),
    ).toContainText("J2 Luna");
    await expect(sol.locator(".plan-notice")).toHaveCount(0);
    await Promise.all([
      table.screenshot({ path: "artifacts/alert-table.png" }),
      luna.screenshot({ path: "artifacts/alert-320.png" }),
    ]);
    await expect(luna.locator('[data-plan-step="attack"]')).toBeVisible({
      timeout: 10_000,
    });
    await expect(luna.locator('.plan-notice[data-notice="time"]')).toHaveCount(
      0,
    );
    await expect(luna.locator('.plan-cell[data-content="me"]')).toHaveAttribute(
      "aria-label",
      /^C5 /,
    );
  } finally {
    await Promise.all(phones.map((p) => p.close()));
  }
});
