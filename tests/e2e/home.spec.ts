import { expect, test } from "@playwright/test";

test("la portada conserva las preferencias y el Anfitrión responde al puntero y al foco", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const title = page.getByRole("heading", {
    level: 1,
    name: "Umbral",
    exact: true,
  });
  await expect(title).toBeInViewport();
  await title
    .getByRole("img")
    .evaluate((image: HTMLImageElement) => image.decode());
  const cover = await page.request.get(
    "/assets/mapas/generated/umbral-twilight.webp",
  );
  expect(cover.headers()["content-type"]).toContain("image/webp");
  const settings = page.getByRole("button", {
    name: "Configuración",
    exact: true,
  });
  const reduce = page.getByLabel("Reducir movimiento", { exact: true });
  const save = page.getByRole("button", { name: "Guardar y volver" });
  await settings.click();
  await reduce.check();
  await save.click();
  await page.reload();
  await settings.click();
  await expect(reduce).toBeChecked();
  await reduce.uncheck();
  await save.click();

  const master = page.locator(".master-illustration");
  const create = page.getByRole("button", { name: "Crear una partida" });
  const join = page.getByRole("button", { name: "Unirse a una partida" });
  await expect(create).toBeInViewport({ ratio: 1 });
  await expect(join).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("button", { name: "Crear partida online" }),
  ).toBeInViewport({ ratio: 1 });
  await title.hover();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro2.PNG");
  await create.hover();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro.PNG");
  await title.hover();
  await join.focus();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro.PNG");
  await title.click();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro2.PNG");
  await page.getByRole("button", { name: "Conocé a los héroes" }).click();
  await expect(master).toBeInViewport();
  await page.getByRole("button", { name: "Volver al menú" }).click();
  await expect(title).toBeInViewport();
  await page.screenshot({ path: "artifacts/home-desktop.png", fullPage: true });
});

test.describe("inicio en celular", () => {
  const width = 320;
  test.use({
    viewport: { width, height: 568 },
    isMobile: true,
    hasTouch: true,
  });

  test("Historia, lectura y diario en pantalla pequeña", async ({ page }) => {
    await page.goto("/");
    const story = page.getByRole("radio", { name: "Historia", exact: true });
    await story.tap();
    await expect(story).toBeChecked();
    await page
      .getByRole("button", { name: "El Abismo Eterno", exact: true })
      .tap();
    await expect(story).toHaveCount(0);
    await expect(
      page.getByRole("radio", { name: "Normal", exact: true }),
    ).toBeChecked();
    await page.getByRole("button", { name: "Campaña", exact: true }).tap();
    const settings = page.getByRole("button", {
      name: "Configuración",
      exact: true,
    });
    await settings.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Configuración" });
    await dialog.getByLabel("Fuente del sistema").check();
    await dialog.getByLabel("Alto contraste").check();
    await expect(
      dialog.getByLabel("Vista previa de las señales"),
    ).toBeVisible();
    expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    await page.screenshot({ path: "artifacts/reading-320.png" });
    await page.keyboard.press("Escape");
    await expect(settings).toBeFocused();
    await page.reload();
    await expect(
      page.locator('.app[data-system-font="true"][data-high-contrast="true"]'),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Diario del viajero" }).tap();
    const book = page.getByRole("dialog", { name: "Diario del viajero" });
    await expect(book).toContainText("Tu primera página");
    await book.getByRole("combobox", { name: "Clase" }).selectOption("mage");
    await expect(book.getByRole("heading", { name: /Mago/ })).toBeVisible();
    expect(await book.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
      true,
    );
    await page.screenshot({ path: "artifacts/book-320.png" });
    await book.getByRole("button", { name: "Cerrar diario" }).tap();
    await expect(book).toHaveCount(0);
  });

  test("cambiar de modo, unirse y recuperar sin desplazamiento horizontal", async ({
    page,
  }) => {
    const fitsWidth = async () => {
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    };
    await page.goto("/");
    const campaign = page.getByRole("button", { name: "Campaña", exact: true });
    const abyss = page.getByRole("button", {
      name: "El Abismo Eterno",
      exact: true,
    });
    const back = page.getByRole("button", { name: "Volver", exact: true });
    await expect(campaign).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("radio", { name: "Normal" })).toBeChecked();
    await fitsWidth();
    await abyss.tap();
    await expect(abyss).toHaveAttribute("aria-pressed", "true");
    const difficulty = page.getByRole("radio", { name: "Descabellado" });
    await difficulty.tap();
    await expect(difficulty).toBeChecked();
    await fitsWidth();
    await page.getByRole("button", { name: "Unirse a una partida" }).tap();
    await expect(page.getByLabel("Código de la mesa")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sentarme a la mesa" }),
    ).toBeDisabled();
    await fitsWidth();
    await back.tap();
    await expect(abyss).toHaveAttribute("aria-pressed", "true");
    await expect(difficulty).toBeChecked();
    await campaign.tap();
    await page
      .getByRole("button", { name: "Continuar una aventura guardada" })
      .tap();
    await expect(
      page.getByLabel("Código privado de recuperación"),
    ).toBeVisible();
    await expect(page.getByLabel("Código de control")).toBeVisible();
    await fitsWidth();
    await back.tap();
    await expect(campaign).toHaveAttribute("aria-pressed", "true");
  });
});
