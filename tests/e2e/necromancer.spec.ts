import { expect, test, type Page } from "@playwright/test";

test("el visor anima siete poses del Nigromante y permite dirigir la legión", async ({
  page,
}) => {
  test.setTimeout(100000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/animaciones?personaje=necromancer&animacion=idle");
  const actions = page.getByRole("combobox", {
    name: "Animación",
    exact: true,
  });
  for (const move of [
    "idle",
    "walk",
    "walkUp",
    "walkDown",
    "basic",
    "special",
    "ultimate",
  ]) {
    await actions.selectOption(move);
    const clip = page.getByLabel("Animación en juego");
    await expect(clip).toBeVisible();
    const time = page.getByLabel("Tiempo", { exact: true });
    const end = Number(await time.getAttribute("max"));
    expect(end).toBeGreaterThan(0);
    if (move === "ultimate") {
      const targets = page.getByRole("button", {
        name: /^Destino /,
        disabled: false,
      });
      await expect(targets).toHaveCount(12);
    }
    await time.fill(String(Math.round(0.82 * end)));
    await expect
      .poll(() =>
        clip.evaluate((el) => {
          const canvas = el as HTMLCanvasElement;
          const pixels = canvas
            .getContext("2d")!
            .getImageData(0, 0, canvas.width, canvas.height).data;
          let total = 0;
          for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) total++;
          return total;
        }),
      )
      .toBeGreaterThan(300);
    if (move === "ultimate")
      await page.screenshot({
        path: "artifacts/necromancer-ultimate.png",
        fullPage: true,
      });
  }
  expect(errors).toEqual([]);
});

test("Osario invoca a un caído y permite deshacer el golpe espectral", async ({
  page,
}) => {
  await page.goto("/laboratorio");
  await page.getByRole("button", { name: "Osario", exact: true }).click();
  await page.getByRole("button", { name: "Iniciar combate" }).click();
  await page.getByRole("button", { name: /Confirmar posiciones/ }).click();
  await page.getByLabel("Acción de Nigromante").selectOption("special");
  await page.locator(".lab-board button[aria-label^=E4]").click();
  await page.getByLabel("Defensa aliada").selectOption("dodge");
  await page.getByRole("button", { name: /Resolver ronda/ }).click();
  await expect(page.getByText("Espíritus aliados · 1")).toBeVisible();
  await expect(
    page
      .locator(".lab-results tbody tr")
      .filter({ hasText: "Golpe espectral" }),
  ).toHaveCount(1);
  await page.screenshot({
    path: "artifacts/necromancer-lab.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Volver un paso" }).click();
  await expect(page.getByText("Espíritus aliados · 1")).toHaveCount(0);
});

test("reserva al Nigromante y carga la mesa con los siete personajes disponibles para elegir", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(110000);
  const phones: Page[] = [];
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Crear una partida" }).click();
    const code = await page.getByTestId("room-code").innerText();
    for (const [name, hero] of [
      ["Nox", "Nigromante"],
      ["Bru", "Bardo"],
    ]) {
      const phone = await browser.newPage({
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      });
      phones.push(phone);
      await phone.goto(baseURL + "/#/join/" + code);
      const radio = phone.getByRole("radio", { name: new RegExp(hero) });
      await radio.tap();
      expect(
        await phone.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(360);
      await phone.getByLabel("Nombre del viajero").fill(name);
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).tap();
      await expect(phone.getByText(/tu lugar está reservado/)).toBeVisible();
    }
    await page.getByRole("button", { name: "Comenzar la aventura" }).click();
    await expect(page.locator(".game-canvas")).toHaveAttribute(
      "data-board-status",
      "ready",
      { timeout: 50000 },
    );
    await expect(phones[0].locator(".plan-status")).toContainText("Nox");
    await page.screenshot({ path: "artifacts/necromancer-board.png" });
  } finally {
    await Promise.all(phones.map((phone) => phone.close()));
  }
});
