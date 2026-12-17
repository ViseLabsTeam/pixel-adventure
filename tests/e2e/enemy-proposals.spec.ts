import { expect, test } from "@playwright/test";

for (const id of ["sentinel", "snake", "wisp", "final-boss"]) {
  test(`la animación en juego de ${id} permite apuntar, controlar efectos y revisar reposo y caminata`, async ({
    page,
  }) => {
    await page.goto(`/animaciones?personaje=${id}`);
    await expect(page.getByRole("combobox", { name: "Personaje" })).toHaveValue(
      id,
    );
    const animation = page.getByRole("combobox", { name: "Animación" });
    const inGame = page.getByLabel("Animación en juego", { exact: true });
    const original = page.getByLabel("Animación original", { exact: true });
    const time = page.getByRole("slider", { name: "Tiempo" });
    const target = page.getByRole("button", {
      name: "Destino 6, 3",
      exact: true,
    });
    const effects = page.getByRole("checkbox", { name: "Efectos" });
    const frame = () =>
      inGame.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

    await expect(animation).toHaveValue("basic");
    await expect(inGame).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Enemigos", exact: true })
        .getByRole("link"),
    ).toHaveCount(4);
    const far = page.getByRole("button", { name: "Destino 7, 3", exact: true });
    if (id === "sentinel" || id === "snake") await expect(far).toBeDisabled();
    else await expect(far).toBeEnabled();
    await expect(target).toBeEnabled();
    await target.click();
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await effects.uncheck();
    await expect(effects).not.toBeChecked();
    await effects.check();
    await expect(effects).toBeChecked();

    for (const action of ["basic", "idle", "walk"]) {
      await test.step(action, async () => {
        await animation.selectOption(action);
        await expect(inGame).toBeVisible();
        if (id === "wisp" && action !== "walk") {
          await expect(original).toBeVisible();
        } else {
          await expect(page.locator(".stage canvas")).toHaveCount(1);
        }
        await page.getByRole("button", { name: "Pausar" }).click();
        await time.fill("0");
        const initial = await frame();
        await time.fill(action === "basic" ? "650" : "320");
        await expect.poll(async () => (await frame()) !== initial).toBe(true);
      });
    }
  });
}
