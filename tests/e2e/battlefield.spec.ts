import { test, expect, type Page } from "@playwright/test";

test("la arquera derriba desde el teléfono y el otro control recibe el nuevo terreno", async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(100000);
  const phones: Page[] = [];
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Crear una partida" }).click();
    const code = await page.getByTestId("room-code").innerText();
    for (const [name, hero] of [
      ["Sol", "Arquera"],
      ["Luna", "Mago"],
    ]) {
      const phone = await browser.newPage({
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      });
      phones.push(phone);
      await phone.goto(baseURL + "/#/join/" + code);
      await phone.getByRole("radio", { name: new RegExp(hero) }).tap();
      await phone.getByLabel("Nombre del viajero").fill(name);
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).tap();
      await expect(phone.getByText(/tu lugar está reservado/)).toBeVisible();
    }
    const [archer, mage] = phones;
    await page.getByRole("button", { name: "Comenzar la aventura" }).click();
    await archer.getByRole("button", { name: /^D2/ }).tap();
    for (const phone of phones) await phone.locator(".plan-commit").tap();
    await archer.getByRole("button", { name: /^E1.*Derribar muro/ }).tap();
    await expect(archer.locator(".plan-feedback")).toContainText("Muro E1");
    await expect(archer.locator(".plan-commit")).toBeEnabled();
    await archer.screenshot({ path: "artifacts/mobile-wall.png" });
    await archer
      .getByRole("button", { name: "Derribar muro", exact: true })
      .tap();
    await expect(mage.locator(".plan-phase")).toContainText("1/2 listos");
    await mage.getByRole("button", { name: "Pasar", exact: true }).tap();
    for (const phone of phones)
      await expect(
        phone.locator(".plan-map [aria-label^=E1]"),
      ).toHaveAccessibleName(/Escombros/, { timeout: 60000 });
  } finally {
    await Promise.all(phones.map((phone) => phone.close()));
  }
});

test("el laboratorio permite abrir un paso, ver los escombros y deshacerlo", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/laboratorio");
  await page.getByRole("button", { name: "Duelo", exact: true }).click();
  await page.getByRole("button", { name: "Iniciar combate" }).click();
  const board = page.locator(".lab-board");
  const tile = (name: string) =>
    board.getByRole("button", { name: new RegExp("^" + name) });
  await expect(board.locator(".field-front")).toHaveCount(1);
  await page.getByText("Tácticas · Intenciones y cobertura").click();
  await expect(page.locator(".field-guide li")).toHaveCount(1);
  await expect(tile("D1")).toHaveAccessibleName(/Cobertura/);
  await tile("D1").click();
  await page.getByText("Confirmar posiciones", { exact: false }).click();
  await expect(tile("E1")).toHaveAccessibleName(/Derribar muro/);
  await tile("E1").click();
  await expect(page.getByLabel("Acción de Guerrero")).toHaveValue("wall-E1");
  await page.screenshot({ path: "artifacts/lab-wall.png", fullPage: true });
  await page.getByText("Resolver ronda", { exact: false }).click();
  await expect(tile("E1")).toHaveAccessibleName(/Escombros/);
  await expect(tile("D1")).not.toHaveAccessibleName(/Cobertura/);
  await page.getByRole("button", { name: "Volver un paso" }).click();
  await expect(tile("E1")).toHaveAccessibleName(/Derribar muro/);
});
