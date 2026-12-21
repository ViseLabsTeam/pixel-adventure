import { expect, test } from "@playwright/test";

test("el visor del mago compara siete animaciones y separa los efectos de los tres hechizos", async ({
  page,
}) => {
  await page.goto("/animaciones?personaje=mage");
  const action = page.getByRole("combobox", { name: "Animación" });
  const time = page.getByRole("slider", { name: "Tiempo" });
  const effects = page.getByRole("checkbox", { name: /Efectos/ });
  const original = page.getByLabel("Animación original", { exact: true });
  const game = page.getByLabel("Animación en juego", { exact: true });
  await expect(page.getByRole("combobox", { name: "Personaje" })).toHaveValue(
    "mage",
  );
  await expect(action).toHaveValue("basic");

  async function framesAt(ms: number) {
    await time.fill(String(ms));
    await expect(time).toHaveValue(String(ms));
    // Esperar a que React dibuje ambos lienzos después de mover el control.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    return {
      original: await original.evaluate((canvas: HTMLCanvasElement) =>
        canvas.toDataURL(),
      ),
      game: await game.evaluate((canvas: HTMLCanvasElement) =>
        canvas.toDataURL(),
      ),
    };
  }

  for (const [spell, cell] of [
    ["basic", "6, 3"],
    ["special", "5, 2"],
    ["ultimate", "4, 3"],
  ] as const) {
    await test.step(spell, async () => {
      await action.selectOption(spell);
      await expect(original).toBeVisible();
      await expect(game).toBeVisible();
      const target = page.getByRole("button", {
        name: `Destino ${cell}`,
        exact: true,
      });
      await target.click();
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Pausar" }).click();
      await expect(effects).toBeChecked();
      const samples = [1200, 2200, 3200, 3900];
      const enabled = [];
      for (const ms of samples) enabled.push(await framesAt(ms));
      await effects.uncheck();
      let changed = false;
      for (const [index, ms] of samples.entries()) {
        const disabled = await framesAt(ms);
        expect(disabled.original === enabled[index].original).toBe(true);
        if (disabled.game !== enabled[index].game) changed = true;
      }
      expect(changed).toBe(true);
      await effects.check();
      const [col, row] = cell.split(", ").map(Number);
      const contact = async () => {
        await framesAt(3159);
        return game.evaluate(
          (canvas: HTMLCanvasElement, [x, y]) => {
            const ctx = canvas.getContext("2d")!;
            const cx = canvas.width / 2 + (x - 5) * 70;
            const cy = canvas.height / 2 + (y - 3) * 70;
            return Array.from(ctx.getImageData(cx - 2, cy - 2, 5, 5).data);
          },
          [col, row],
        );
      };
      const flash = await contact();
      await effects.uncheck();
      expect(await contact()).not.toEqual(flash);
    });
  }

  async function checkLightingAt(ms: number) {
    const frames = await framesAt(ms);
    const { maskChanges, litPixels } = await page.evaluate(() => {
      function pixels(label: string) {
        const canvas = document.querySelector<HTMLCanvasElement>(
          `canvas[aria-label="${label}"]`,
        )!;
        return canvas
          .getContext("2d")!
          .getImageData(0, 0, canvas.width, canvas.height);
      }
      const original = pixels("Animación original");
      const game = pixels("Animación en juego");
      if (original.width !== game.width || original.height !== game.height) {
        throw new Error("Los lienzos del mago tienen distintas dimensiones");
      }
      let maskChanges = 0;
      let litPixels = 0;
      const a = original.data;
      const b = game.data;
      for (let i = 0; i < a.length; i += 4) {
        const opaque = a[i + 3] > 127;
        if (opaque !== b[i + 3] > 127) maskChanges++;
        else if (
          opaque &&
          (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])
        )
          litPixels++;
      }
      return { maskChanges, litPixels };
    });
    expect(maskChanges, `Silueta a ${ms} ms`).toBe(0);
    expect(litPixels, `Iluminación a ${ms} ms`).toBeGreaterThan(0);
    return frames;
  }

  for (const movement of ["idle", "walk", "walkUp", "walkDown"]) {
    await test.step(movement, async () => {
      await action.selectOption(movement);
      await expect(original).toBeVisible();
      await expect(game).toBeVisible();
      await expect(effects).toBeHidden();
      await page.getByRole("button", { name: "Pausar" }).click();
      const start = await checkLightingAt(0);
      const next = await checkLightingAt(780);
      expect(next.game !== start.game).toBe(true);
      expect(next.original !== start.original).toBe(true);
    });
  }
});
