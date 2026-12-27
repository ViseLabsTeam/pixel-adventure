import { expect, test, type Page } from "@playwright/test";

test("dos controles planifican en paralelo y resuelven en orden de mesa", async ({
  browser,
  page: table,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await table.goto("/");
  await table.getByRole("button", { name: "Crear una partida" }).click();
  const code = await table.getByTestId("room-code").innerText();
  const phones: Page[] = [];
  try {
    for (const [name, hero] of [
      ["Ada", "Arquera"],
      ["Bruno", "Mago"],
    ]) {
      const phone = await browser.newPage({
        viewport: {
          width: phones.length ? 320 : 390,
          height: phones.length ? 568 : 844,
        },
        hasTouch: true,
        isMobile: true,
      });
      phones.push(phone);
      await phone.goto(`${baseURL}/#/join/${code}`);
      await phone.getByRole("radio", { name: new RegExp(hero) }).tap();
      await phone.getByLabel("Nombre del viajero").fill(name);
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).tap();
      await expect(phone.getByText(/tu lugar está reservado/)).toBeVisible();
    }
    await table.getByRole("button", { name: "Comenzar la aventura" }).click();
    const [archer, mage] = phones;
    await expect(
      archer.locator(".plan-map .field-front").first(),
    ).toBeVisible();
    await mage.locator(".tactics-toggle").tap();
    await expect(mage.locator(".field-guide li").first()).toBeVisible();
    await mage.getByRole("button", { name: "Cerrar tácticas" }).tap();
    await mage.getByRole("button", { name: /^D5/ }).tap();
    await Promise.all(
      phones.map((phone) => phone.locator(".plan-commit").tap()),
    );
    for (const phone of phones) {
      await expect(phone.locator('[data-plan-step="attack"]')).toBeVisible();
      await phone.locator('button[data-hit="true"]').first().tap();
      const preview = phone.locator("#plan-preview");
      await expect(preview).toContainText("% impacto");
      const cell = await preview.locator(".order-cell").textContent();
      await phone.locator('.skill-key[data-skill="special"]').tap();
      await expect(preview.locator(".order-cell")).toHaveText(cell!);
      await expect(preview).toContainText("100");
      await phone.locator('.skill-key[data-skill="basic"]').tap();
      await expect(phone.locator(".plan-commit")).toBeEnabled();
      await phone.screenshot({
        path: "artifacts/field-" + phone.viewportSize()?.width + ".png",
      });
      expect(
        await phone.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await mage.locator(".plan-commit").tap();
    await expect(archer.locator(".plan-phase")).toContainText("1/2 listos");
    await expect(mage.locator(".plan-receipt")).toContainText("→");
    await expect(archer.locator(".plan-receipt")).toHaveCount(0);
    await mage.screenshot({ path: "artifacts/receipt-320.png" });
    await archer.locator(".plan-commit").tap();
    await archer.locator(".wheel-stop").tap();
    await mage.locator(".wheel-stop").tap();
    await expect(table.locator(".game-canvas")).toHaveAttribute(
      "data-board-status",
      "ready",
    );
    // Si los jugadores no esquivan, también debe terminar la ronda enemiga.
    await expect(archer.locator('[data-plan-step="position"]')).toBeVisible({
      timeout: 60_000,
    });
    await table.screenshot({ path: "artifacts/field-board.png" });
  } finally {
    await Promise.all(phones.map((phone) => phone.close()));
  }
});
