import { expect, test } from "@playwright/test";

for (const [hero, fraction, x] of [
  ["warrior", 0.64, 315],
  ["mage", 0.91, 525],
  ["archer", 0.81, 525],
] as const) {
  test(`La ulti de ${hero} alcanza varias casillas en el visor`, async ({
    page,
  }) => {
    await page.goto(
      `/animaciones?personaje=${hero}&animacion=ultimate&alcance=1`,
    );
    const game = page.getByLabel("Animación en juego", { exact: true });
    const multi = page.getByRole("checkbox", { name: "Varios enemigos" });
    const effects = page.getByRole("checkbox", { name: /Efectos/ });
    const time = page.getByRole("slider", { name: "Tiempo" });
    await expect(game).toBeVisible();
    await expect(multi).toBeChecked();
    const ms = Math.round(Number(await time.getAttribute("max")) * fraction);
    const sample = async (enabled: boolean) => {
      await effects.setChecked(enabled);
      // El visor vuelve al inicio al alternar los efectos.
      await time.fill(String(ms));
      await expect(time).toHaveValue(String(ms));
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      return game.evaluate((canvas: HTMLCanvasElement, x) => {
        const pixels = canvas
          .getContext("2d")!
          .getImageData(x - 16, 155, 32, 40).data;
        return pixels.reduce((total, value) => total + value, 0);
      }, x);
    };
    const off = await sample(false);
    const on = await sample(true);
    expect(on).not.toBe(off);
    await multi.uncheck();
    await expect(
      page.getByRole("button", { name: "Destino 6, 3", exact: true }),
    ).toBeEnabled();
  });
}

for (const { id, label, impacts } of [
  {
    id: "paladin",
    label: "El paladín",
    impacts: { basic: 0.74 },
  },
  {
    id: "archer",
    label: "La arquera",
    impacts: { basic: 0.79, special: 0.79, ultimate: 0.81 },
  },
] as const) {
  test(`${label} conserva la silueta y dirige los efectos a casillas válidas`, async ({
    page,
  }) => {
    await page.goto(`/animaciones?personaje=${id}`);
    const action = page.getByRole("combobox", { name: "Animación" });
    const time = page.getByRole("slider", { name: "Tiempo" });
    const effects = page.getByRole("checkbox", { name: /Efectos/ });
    const reference = page.getByLabel("Animación original", { exact: true });
    const game = page.getByLabel("Animación en juego", { exact: true });
    const target = (x: number, y: number) =>
      page.getByRole("button", { name: `Destino ${x}, ${y}`, exact: true });
    await expect(page.getByRole("combobox", { name: "Personaje" })).toHaveValue(
      id,
    );
    await expect(action).toHaveValue("basic");

    async function pause(name: string) {
      await action.selectOption(name);
      await expect(reference).toBeVisible();
      await expect(game).toBeVisible();
      await page.getByRole("button", { name: "Pausar" }).click();
    }

    async function seek(ms: number) {
      await time.fill(String(ms));
      await expect(time).toHaveValue(String(ms));
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    }

    for (const name of ["idle", "walk", "walkUp", "walkDown"]) {
      await test.step(name, async () => {
        await pause(name);
        await expect(effects).toBeHidden();
        for (const ms of [0, 780]) {
          await seek(ms);
          const result = await game.evaluate((canvas: HTMLCanvasElement) => {
            const original = document.querySelector<HTMLCanvasElement>(
              'canvas[aria-label="Animación original"]',
            )!;
            const read = (c: HTMLCanvasElement) =>
              c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
            const a = read(original),
              b = read(canvas);
            let lit = 0,
              changed = 0;
            for (let i = 0; i < a.length; i += 4) {
              const opaque = a[i + 3] > 127;
              if (opaque !== b[i + 3] > 127) changed++;
              if (
                opaque &&
                (a[i] !== b[i] ||
                  a[i + 1] !== b[i + 1] ||
                  a[i + 2] !== b[i + 2])
              )
                lit++;
            }
            return { lit, changed };
          });
          expect(result.changed, `Silueta a ${ms} ms`).toBe(0);
          expect(result.lit, `Iluminación a ${ms} ms`).toBeGreaterThan(0);
        }
      });
    }

    if (id === "paladin") {
      for (const [name, flashes] of [
        ["special", [0.61]],
        ["ultimate", [0.58, 0.7]],
      ] as const) {
        await test.step(`${name} cubre el área sin elegir blanco`, async () => {
          await pause(name);
          const cells = page.getByRole("button", { name: /^Destino / });
          await expect(cells).toHaveCount(45);
          await expect(
            page.getByRole("button", { name: /^Destino /, disabled: false }),
          ).toHaveCount(0);
          const duration = Number(await time.getAttribute("max"));
          expect(duration).toBeGreaterThan(0);
          async function sampleArea(ms: number) {
            await seek(ms);
            return game.evaluate(
              (canvas: HTMLCanvasElement, radius) => {
                const ctx = canvas.getContext("2d")!;
                const top = ctx.getImageData(0, 0, canvas.width, 3).data;
                const margin = top.every(
                  (value, i) => i % 4 !== 3 || value === 0,
                );
                const neighbors = [
                  [1, 0],
                  [-1, 0],
                  [0, 1],
                  [0, -1],
                  [1, 1],
                  [1, -1],
                  [-1, 1],
                  [-1, -1],
                ];
                // En la ulti la onda recorre las casillas, sin iluminar todos los centros a la vez.
                const patches = neighbors.map(([dx, dy]) => {
                  const pixels = ctx.getImageData(
                    canvas.width / 2 + dx * 70 - radius,
                    canvas.height / 2 + dy * 70 - radius,
                    2 * radius + 1,
                    2 * radius + 1,
                  ).data;
                  return pixels.reduce((sum, value) => sum + value, 0);
                });
                return { margin, patches };
              },
              name === "special" ? 5 : 34,
            );
          }
          for (const fraction of flashes) {
            const ms = Math.ceil(duration * fraction);
            await effects.check();
            const on = await sampleArea(ms);
            expect(on.margin, `Borde superior a ${ms} ms`).toBe(true);
            await effects.uncheck();
            const off = await sampleArea(ms);
            const changed = on.patches.map(
              (pixels, i) => pixels !== off.patches[i],
            );
            if (name === "special") {
              expect(changed).toEqual([
                true,
                true,
                true,
                true,
                false,
                false,
                false,
                false,
              ]);
            } else {
              expect(
                changed.filter(Boolean).length,
                `Onda expansiva a ${ms} ms`,
              ).toBeGreaterThanOrEqual(4);
            }
          }
        });
      }
    }

    for (const [name, fraction] of Object.entries(impacts)) {
      await test.step(name, async () => {
        await pause(name);
        await expect(target(5, 3)).toBeDisabled();
        await expect(target(6, 3)).toBeEnabled();
        if (id === "archer") {
          await expect(target(8, 3)).toBeEnabled();
          await expect(target(7, 4)).toBeEnabled();
          await expect(target(8, 4)).toBeDisabled();
        } else {
          await expect(target(7, 3)).toBeDisabled();
          await expect(target(6, 4)).toBeDisabled();
        }
        await target(6, 3).click();
        await expect(target(6, 3)).toHaveAttribute("aria-pressed", "true");
        await expect(effects).toBeChecked();
        const ms = Math.ceil(Number(await time.getAttribute("max")) * fraction);
        expect(ms).toBeGreaterThan(0);
        async function sample() {
          await seek(ms);
          return {
            reference: await reference.evaluate((canvas: HTMLCanvasElement) =>
              canvas.toDataURL(),
            ),
            contact: await game.evaluate((canvas: HTMLCanvasElement) =>
              Array.from(
                canvas
                  .getContext("2d")!
                  .getImageData(
                    canvas.width / 2 + 70 - 5,
                    canvas.height / 2 - 5,
                    11,
                    11,
                  ).data,
              ),
            ),
          };
        }
        const on = await sample();
        await effects.uncheck();
        const off = await sample();
        expect(on.reference === off.reference).toBe(true);
        expect(on.contact).not.toEqual(off.contact);
      });
    }
  });
}
