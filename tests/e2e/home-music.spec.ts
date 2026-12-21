import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    musicLoops: Set<AudioBufferSourceNode>;
    homeBuffer?: AudioBuffer;
  }
}

async function observeMusic(page: Page) {
  await page.addInitScript(() => {
    // Observamos las fuentes reales de Web Audio sin reemplazar la reproducción.
    window.musicLoops = new Set();
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (!this.loop) return;
      if (this.buffer) window.homeBuffer ??= this.buffer;
      window.musicLoops.add(this);
      this.addEventListener("ended", () => window.musicLoops.delete(this));
    };
  });
}

async function expectLoops(page: Page, count: number) {
  await expect
    .poll(() => page.evaluate(() => window.musicLoops.size))
    .toBe(count);
}

test("el inicio respeta el gesto, el silencio guardado y el regreso desde los formularios", async ({
  page,
}) => {
  await observeMusic(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const activate = page.getByRole("button", { name: "Activar música" });
  const mute = page.getByRole("button", { name: "Silenciar música" });
  await expect(activate).toBeVisible();
  await expectLoops(page, 0);
  await page.locator("h1").click();
  await expectLoops(page, 1);
  await mute.click();
  await expectLoops(page, 0);
  await page.reload();
  await page.locator("h1").click();
  await page.getByRole("button", { name: "Unirse a una partida" }).click();
  await page.getByRole("button", { name: "Volver", exact: true }).click();
  await expect(activate).toBeVisible();
  await expectLoops(page, 0);
  await activate.press("Enter");
  await expectLoops(page, 1);
  await page.getByRole("button", { name: "Entrenar ruletas" }).click();
  await expectLoops(page, 0);
  await page.getByRole("button", { name: "Cerrar entrenamiento" }).click();
  await expectLoops(page, 1);
  for (const name of [
    "Unirse a una partida",
    "Continuar una aventura guardada",
  ]) {
    await page.getByRole("button", { name }).click();
    await expectLoops(page, 0);
    await page.getByRole("button", { name: "Volver", exact: true }).click();
    await expectLoops(page, 1);
  }
  await page.getByRole("button", { name: "Configuración" }).click();
  const volume = page.getByRole("slider", { name: "Volumen" });
  await volume.press("Home");
  await expectLoops(page, 0);
  await volume.press("ArrowRight");
  await expectLoops(page, 1);
});

test("cambia de la música de inicio a la de partida y vuelve sin solapar bucles", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await observeMusic(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Activar música" }).click();
  await expectLoops(page, 1);
  const tracks = () =>
    page.evaluate(() =>
      [...window.musicLoops].map((source) => {
        if (!source.buffer?.duration || source.context.state !== "running")
          return "inactive";
        return source.buffer === window.homeBuffer ? "home" : "table";
      }),
    );
  expect(await tracks()).toEqual(["home"]);
  expect(await page.evaluate(() => window.homeBuffer?.duration)).toBe(24);
  await page.getByRole("button", { name: "Crear una partida" }).click();
  const code = await page.getByTestId("room-code").innerText();
  await expectLoops(page, 0);
  const players = [await browser.newPage(), await browser.newPage()];
  try {
    for (const [index, player] of players.entries()) {
      await player.goto(`${baseURL}/#/join/${code}`);
      await player.getByRole("radio").nth(index).click();
      await player.getByLabel("Nombre del viajero").fill(["Ana", "Leo"][index]);
      await player.getByRole("button", { name: "Sentarme a la mesa" }).click();
      await expect(player.getByText(/tu lugar está reservado/)).toBeVisible();
    }
    await page.getByRole("button", { name: "Comenzar la aventura" }).click();
    await expect(
      page.getByRole("timer", { name: "Tiempo restante del turno" }),
    ).toBeVisible();
    // La primera sala usa una melodía y dos capas de combate sincronizadas.
    await expect.poll(tracks).toEqual(["table", "table", "table"]);
    await page.getByRole("button", { name: "Opciones de la mesa" }).click();
    await page.getByRole("button", { name: "Volver al inicio" }).click();
    await expect(
      page.getByRole("button", { name: "Silenciar música" }),
    ).toBeVisible();
    await expect.poll(tracks).toEqual(["home"]);
  } finally {
    for (const player of players) await player.close();
  }
});
