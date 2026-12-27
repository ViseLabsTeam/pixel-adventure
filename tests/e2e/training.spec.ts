import { expect, test } from "@playwright/test";

for (const [width, height, cell, chance, vote] of [
  [320, 568, "D1", 26, "En contra"],
  [390, 844, "D2", 29, "A favor"],
] as const) {
  test(`ensaya una ronda y el tesoro en ${width}px sin crear una mesa`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const requests: string[] = [];
    page.on("request", (r) => {
      if (
        r.method() === "POST" &&
        new URL(r.url()).pathname.startsWith("/api/")
      )
        requests.push(new URL(r.url()).pathname);
    });
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name });
    const guide = page.locator("dialog.training");
    const fits = async () => {
      expect(await guide.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(
        true,
      );
    };
    await button("Cómo jugar").click();
    await expect(guide).toContainText(
      "20 s para ubicarte y otros 20 s para atacar",
    );
    await expect(button(/C1/)).toHaveCount(0);
    await button(/^B1/).click();
    await expect(button("Mover a B1")).toBeDisabled();
    await expect(guide).toContainText("Fuera de alcance");
    await button(new RegExp("^" + cell)).click();
    await fits();
    await page.screenshot({ path: testInfo.outputPath("posicion.png") });
    await button("Mover a " + cell).click();
    await expect(button("Confirmar ataque")).toBeDisabled();
    await button("Elegir blanco").click();
    await expect(guide).toContainText(chance + "% de impacto");
    await fits();
    await page.screenshot({ path: testInfo.outputPath("ataque.png") });
    await button("Confirmar ataque").click();
    await expect(guide).toContainText(chance + "% verde");
    await button("Practicar ataque").click();
    await expect(button("Detener")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button("Practicar ataque")).toBeEnabled();
    await button("Practicar ataque").click();
    await button("Detener").press("Enter");
    await button("Practicar esquive").click();
    await button("Detener").click();
    await button("Curación").click();
    await expect(guide).toContainText("el veneno sigue");
    await button("Pureza").click();
    await expect(button("Abrir mi cofre")).toBeDisabled();
    await button("Furia").click();
    await button("Abrir mi cofre").click();
    await expect(guide).toContainText("Furia");
    await button(vote).click();
    await expect(guide).toContainText(
      vote === "A favor" ? "Pacto aceptado" : "Empate",
    );
    await button("Estoy listo").click();
    await expect(guide).toContainText("¡Lista para la aventura!");
    await button("Volver al inicio").click();
    await button("Cómo jugar").click();
    await expect(button("Elegí una casilla")).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(guide).toHaveCount(0);
    expect(requests).toHaveLength(0);
  });
}
