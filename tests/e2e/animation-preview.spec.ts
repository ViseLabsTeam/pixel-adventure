import { expect, test } from "@playwright/test";

test("previsualiza animaciones y descarta un GIF local sin iniciar partida ni escribir en el servidor", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      writes.push(request.method());
    }
  });

  await page.goto("/animaciones");
  const character = page.getByRole("combobox", { name: "Personaje" });
  const animation = page.getByRole("combobox", { name: "Animación" });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  await expect(character).toHaveValue("goblin-archer");
  await expect(animation).toHaveValue("basic");
  await button("Pausar").click();
  await button("Reproducir").click();
  await button("Casilla 1, 1").click();
  await button("Reiniciar").click();

  await character.selectOption("wisp");
  await expect(character).toHaveValue("wisp");
  await animation.selectOption("idle");
  await expect(animation).toHaveValue("idle");
  await animation.selectOption("basic");
  await expect(animation).toHaveValue("basic");
  await expect(canvas).toBeVisible();

  const proposal = page.getByText("Propuesta", { exact: true });
  await expect(proposal).toBeHidden();
  await page
    .locator('input[type="file"]')
    .setInputFiles("assets/enemigos/wisp/basic.gif");
  await expect(proposal).toBeVisible();
  await button("Descartar").click();
  await expect(proposal).toBeHidden();
  await expect(button("Descartar")).toBeHidden();
  await expect(canvas).toBeVisible();
  await expect(character).toHaveValue("wisp");
  await expect(animation).toHaveValue("basic");
  expect(writes).toEqual([]);
});

test("compara el disparo original y el del juego a 600 ms a distancia y en una casilla adyacente", async ({
  page,
}) => {
  await page.goto("/animaciones");
  const original = page.getByLabel("Animación original", { exact: true });
  const inGame = page.getByLabel("Animación en juego", { exact: true });
  const current = page.getByLabel("Animación actual", { exact: true });
  await expect(current).toBeHidden();
  const time = page.getByRole("slider", { name: "Tiempo" });
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByRole("button", { name: "Reproducir" })).toBeVisible();

  async function compareFrames() {
    await expect(original).toBeVisible();
    await expect(inGame).toBeVisible();
    await time.fill("600");
    await expect(time).toHaveValue("600");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const pixels = (label: string) => {
            const canvas = document.querySelector<HTMLCanvasElement>(
              `canvas[aria-label="${label}"]`,
            )!;
            return canvas
              .getContext("2d")!
              .getImageData(0, 0, canvas.width, canvas.height).data;
          };
          const a = pixels("Animación original");
          const b = pixels("Animación en juego");
          return (
            a.length === b.length &&
            a.some(Boolean) &&
            b.some(Boolean) &&
            a.some((value, index) => value !== b[index])
          );
        }),
      )
      .toBe(true);
  }

  await compareFrames();
  const above = page.getByRole("button", { name: "Casilla 5, 1", exact: true });
  await above.click();
  await expect(above).toHaveAttribute("aria-pressed", "true");
  await compareFrames();
  await page.getByRole("button", { name: "Destino 6, 3", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Casilla 6, 3", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await compareFrames();
  await page.getByRole("combobox", { name: "Personaje" }).selectOption("wisp");
  await expect(original).toBeVisible();
  await expect(inGame).toBeVisible();
  await expect(current).toBeHidden();
});

test("el arquero original y el del juego se animan en los tres reposos y las tres caminatas", async ({
  page,
}) => {
  await page.goto("/animaciones");
  const animation = page.getByRole("combobox", { name: "Animación" });
  const time = page.getByRole("slider", { name: "Tiempo" });
  const frame = (label: string) =>
    page
      .getByLabel(label, { exact: true })
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  for (const action of [
    "idle",
    "idleUp",
    "idleDown",
    "walk",
    "walkUp",
    "walkDown",
  ]) {
    await test.step(action, async () => {
      await animation.selectOption(action);
      await page.getByRole("button", { name: "Pausar" }).click();
      await expect(
        page.getByLabel("Animación en juego", { exact: true }),
      ).toBeVisible();
      await time.fill("0");
      const original = await frame("Animación original");
      const inGame = await frame("Animación en juego");
      const ms = action.startsWith("walk") ? "780" : "185";
      await time.fill(ms);
      await expect(time).toHaveValue(ms);
      await expect
        .poll(async () => {
          const nextOriginal = await frame("Animación original");
          const nextInGame = await frame("Animación en juego");
          return {
            originalAnimado: nextOriginal !== original,
            juegoAnimado: nextInGame !== inGame,
            distintos: nextOriginal !== nextInGame,
          };
        })
        .toEqual({
          originalAnimado: true,
          juegoAnimado: true,
          distintos: true,
        });
    });
  }
});

test("el goblin compara ataques adyacentes y reposo, y muestra solo la caminata en juego", async ({
  page,
}) => {
  await page.goto("/animaciones?personaje=goblin");
  const animation = page.getByRole("combobox", { name: "Animación" });
  const time = page.getByRole("slider", { name: "Tiempo" });
  const inGame = page.getByLabel("Animación en juego", { exact: true });
  const original = page.getByLabel("Animación original", { exact: true });
  const gameFrame = () =>
    inGame.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.getByRole("combobox", { name: "Personaje" })).toHaveValue(
    "goblin",
  );
  await expect(animation).toHaveValue("basic");
  await expect(inGame).toBeVisible();
  await expect(original).toBeVisible();
  await button("Pausar").click();
  for (const prefix of ["Casilla", "Destino"]) {
    for (const cell of ["5, 3", "7, 3", "6, 4"]) {
      await expect(button(`${prefix} ${cell}`)).toBeDisabled();
    }
  }
  for (const cell of ["4, 3", "5, 2", "6, 3", "5, 4"]) {
    await button(`Casilla ${cell}`).click();
    await expect(button(`Destino ${cell}`)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  const effects = page.getByRole("checkbox", { name: "Efectos" });
  await expect(effects).toBeChecked();
  await effects.uncheck();
  await time.fill("250");
  await expect(time).toHaveValue("250");
  const withoutSlash = await gameFrame();
  await effects.check();
  await time.fill("250");
  await expect(time).toHaveValue("250");
  await expect
    .poll(async () => (await gameFrame()) !== withoutSlash)
    .toBe(true);
  await expect(button("Reproducir")).toBeVisible();
  for (const action of ["idle", "walk"]) {
    await animation.selectOption(action);
    await button("Pausar").click();
    await expect(inGame).toBeVisible();
    if (action === "idle") await expect(original).toBeVisible();
    else await expect(page.locator("canvas")).toHaveCount(1);
    await time.fill("250");
    const right = await gameFrame();
    const left = page.getByRole("checkbox", { name: "Mirar a la izquierda" });
    await left.check();
    await expect(left).toBeChecked();
    await expect.poll(async () => (await gameFrame()) !== right).toBe(true);
  }
});
