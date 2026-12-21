import { expect, test } from "@playwright/test";
import { createTable } from "./campaign";

test("la vista previa abre la expedición del nivel 2", async ({
  page: host,
  baseURL,
}) => {
  await host.goto(baseURL + "/mapas/santuario");
  await host.getByTestId("moon-sites").click();
  const details = host.getByTestId("moon-site-detail");
  await expect(details.locator("option")).toHaveCount(13);
  await details.locator("select").selectOption("moon-lotus-19-44");
  await expect(details).toContainText("Loto de rocío");
  await host.keyboard.press("Escape");
  await host.locator('a[href="/#/santuario"]').click();

  const request = host.waitForRequest("**/api/campaigns");
  await createTable(host, "expedition");
  expect((await request).postDataJSON()).toMatchObject({
    stage: 2,
    dungeon: true,
    tactical: true,
  });
});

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
    await host.goto(baseURL!);
    const code = await createTable(host, "sanctuary");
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
    const belt = (index: number) =>
      phones[index].locator(".belt .potion-slot.filled");
    await expect(first.locator(".potion-panel")).toContainText("1 / 4");
    await expect(belt(1)).toHaveCount(1);
    await expect(host.locator(".game-canvas")).toHaveAttribute(
      "aria-label",
      /Ada: casilla 20,44/,
    );
    await expect(lotus).toBeEnabled();
    await lotus.click();
    await expect(first.locator(".potion-panel")).toContainText("2 / 4");
    await expect(belt(1)).toHaveCount(1);
    await expect(host.locator('.game-canvas[data-stage="2"]')).toHaveAttribute(
      "data-board-status",
      "ready",
      { timeout: 45000 },
    );
    await Promise.all(phones.map((phone) => phone.reload()));
    await expect(belt(0)).toHaveCount(2);
    await expect(belt(1)).toHaveCount(1);
    const end = first.getByRole("button", { name: "Finalizar turno" });
    await expect(end).toBeEnabled();
    await expect(lotus).toHaveCount(0);
    await end.click();
    await expect(second.locator(".potion-panel")).toContainText("1 / 4");
    await expect(
      second.getByRole("button", { name: /Loto.*poción/ }),
    ).toHaveCount(0);
  } finally {
    await Promise.all([host, ...phones].map((page) => page.close()));
  }
});
