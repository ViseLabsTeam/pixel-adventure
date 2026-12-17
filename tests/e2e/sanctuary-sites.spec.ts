import { expect, test } from "@playwright/test";

test("el primer loto del Santuario entrega una sola poción al reconectar", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const host = await browser.newPage();
  const phones = await Promise.all(
    [360, 390].map((width) =>
      browser.newPage({
        viewport: { width, height: 680 },
        isMobile: true,
        hasTouch: true,
      }),
    ),
  );
  try {
    await host.goto(baseURL + "/mapas/santuario");
    await host.getByTestId("moon-sites").click();
    const details = host.getByTestId("moon-site-detail");
    await expect(details.locator("option")).toHaveCount(13);
    await details.locator("select").selectOption("moon-lotus-19-44");
    await expect(details).toContainText("Loto de rocío");
    await host.keyboard.press("Escape");
    await host.locator('a[href="/#/santuario"]').click();
    await host.getByRole("button", { name: "Crear una partida" }).click();
    const code = await host.getByTestId("room-code").innerText();
    for (const [index, phone] of phones.entries()) {
      const name = index === 0 ? "Ada" : "Bruno";
      await phone.goto(baseURL + "/#/join/" + code);
      await phone.getByRole("radio").nth(index).click();
      await phone.getByLabel("Nombre del viajero").fill(name);
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).click();
      await expect(phone.getByText(name + ", tu lugar")).toBeVisible();
    }
    await host.getByRole("button", { name: "Comenzar la aventura" }).click();
    const [first, second] = phones;
    const lotus = first.getByRole("button", { name: /Loto.*poción/ });
    const potions = (index: number) => phones[index].locator(".potion-panel");
    await expect(potions(0)).toContainText("1 / 4");
    await lotus.click();
    await expect(potions(0)).toContainText("2 / 4");
    await expect(potions(1)).toContainText("1 / 4");
    await expect(host.locator('.game-canvas[data-stage="2"]')).toHaveAttribute(
      "data-board-status",
      "ready",
      { timeout: 45000 },
    );
    await first.reload();
    await expect(potions(0)).toContainText("2 / 4");
    await expect(lotus).toHaveCount(0);
    await expect(
      second.getByRole("button", { name: /Loto.*poción/ }),
    ).toHaveCount(0);
  } finally {
    await Promise.all([host, ...phones].map((page) => page.close()));
  }
});
