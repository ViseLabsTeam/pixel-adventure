import { expect, test, type Page } from "@playwright/test";

// Arrancar en pausa permite comparar poses sin que el reloj avance entre lecturas.
test.use({ reducedMotion: "reduce" });

async function preview(page: Page, actor: string, action: string) {
  await page.goto(`/animaciones?personaje=${actor}&animacion=${action}`);
  const game = page.getByLabel("Animación en juego", { exact: true });
  await expect(game).toBeVisible();
  return game;
}

async function seek(page: Page, ms: number) {
  const time = page.getByRole("slider", { name: "Tiempo" });
  await time.fill(String(ms));
  await expect(time).toHaveValue(String(ms));
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

test("la arquera cambia de cuadro a la vez que el original antes de soltar la flecha", async ({
  page,
}) => {
  for (const action of ["basic", "special"]) {
    const game = await preview(page, "archer", action);
    await page.getByRole("checkbox", { name: "Efectos" }).uncheck();
    await seek(page, 2040);
    const samePose = await game.evaluate((canvas: HTMLCanvasElement) => {
      const original = document.querySelector<HTMLCanvasElement>(
        'canvas[aria-label="Animación original"]',
      )!;
      const pixels = (c: HTMLCanvasElement) =>
        c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      const before = pixels(original);
      // El retoque cambia el color, pero conserva la silueta.
      return pixels(canvas).every((v, i) => i % 4 !== 3 || v === before[i]);
    });
    expect(samePose, action).toBe(true);
  }
});

test("la arquera conserva la empuñadura y no deja restos de flechas en el especial", async ({
  page,
}) => {
  const game = await preview(page, "archer", "special");
  await page.getByRole("checkbox", { name: "Efectos" }).uncheck();
  for (const ms of [2800, 2900, 3670, 3890]) {
    await seek(page, ms);
    const { grip, debris } = await game.evaluate(
      (canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext("2d")!;
        const x = canvas.width / 2,
          y = canvas.height / 2;
        // Piel y madera de la mano extendida. La máscara anterior borraba ambas.
        const hand = ctx.getImageData(x + 21, y - 52, 18, 25).data;
        let grip = 0;
        for (let i = 0; i < hand.length; i += 4) {
          if (hand[i + 3] > 80 && hand[i] > 120 && hand[i] > hand[i + 2])
            grip++;
        }
        const beyond = ctx.getImageData(x + 50, y - 120, 100, 175).data;
        return { grip, debris: beyond.some((v, i) => i % 4 === 3 && v > 10) };
      },
    );
    if (ms < 3000) expect(grip, `Mano a ${ms} ms`).toBeGreaterThan(30);
    expect(debris, `Restos a ${ms} ms`).toBe(false);
  }
});

test("en la ulti de la arquera el brazo continúa hasta el arco", async ({
  page,
}) => {
  const game = await preview(page, "archer", "ultimate");
  await page.getByRole("checkbox", { name: "Efectos" }).uncheck();
  for (const ms of [6090, 6810]) {
    await seek(page, ms);
    const pose = await game.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const x = canvas.width / 2,
        y = canvas.height / 2;
      const { data, width } = ctx.getImageData(x, y - 65, 40, 45);
      const columns = Array<number>(width).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 10) columns[(i / 4) % width]++;
      }
      return {
        gap: columns.slice(0, 11).includes(0),
        raised: columns.slice(18).some((value) => value > 0),
      };
    });
    // Al bajar el brazo no debe quedar un segundo arco en la posición de tiro.
    expect(pose, `Arco a ${ms} ms`).toEqual({
      gap: false,
      raised: ms === 6090,
    });
  }
});

test("la base del rayo acompaña al arco cuando la arquera lo baja", async ({
  page,
}) => {
  const game = await preview(page, "archer", "ultimate");
  await seek(page, 6810);
  const beam = await game.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    const x = canvas.width / 2,
      y = canvas.height / 2;
    // El haz debe pasar justo delante del arco bajo, no por el anterior.
    const visible = (dx: number, dy: number) =>
      ctx.getImageData(x + dx, y + dy, 1, 1).data[3] > 80;
    return { low: visible(15, -29), high: visible(23, -49) };
  });
  expect(beam).toEqual({ low: true, high: false });
});

test("el escudo sigue delante del paladín al terminar el especial", async ({
  page,
}) => {
  const game = await preview(page, "paladin", "special");
  await page.getByRole("checkbox", { name: "Efectos" }).uncheck();
  for (const ms of [6840, 6900, 7300, 7390]) {
    await seek(page, ms);
    const silver = await game.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const { data } = ctx.getImageData(
        canvas.width / 2 + 7,
        canvas.height / 2 - 53,
        27,
        63,
      );
      let lit = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i + 3] > 80 &&
          data[i] > 80 &&
          data[i + 1] > 100 &&
          data[i + 2] > 105
        )
          lit++;
      }
      return lit;
    });
    // El escudo supera los 500 píxeles claros y el guante solo no alcanza 250.
    expect(silver, `Escudo a ${ms} ms`).toBeGreaterThan(400);
  }
});

for (const [id, ms] of [
  ["mage", 3510],
  ["wisp", 1045],
] as const) {
  test(`el visor deja espacio para el impacto vertical de ${id}`, async ({
    page,
  }) => {
    const game = await preview(page, id, "basic");
    for (const row of [1, 5]) {
      await page
        .getByRole("button", { name: `Destino 5, ${row}`, exact: true })
        .click();
      await seek(page, ms);
      const margin = await game.evaluate((canvas: HTMLCanvasElement, up) => {
        const ctx = canvas.getContext("2d")!;
        const { width, height } = canvas;
        const extra = height / 2 - 2.5 * 70;
        const visible = (y: number, h: number) =>
          ctx
            .getImageData(0, y, width, h)
            .data.some((v, i) => i % 4 === 3 && v > 10);
        return {
          pastGrid: extra > 0 && visible(up ? 0 : height - extra, extra),
          clipped: visible(up ? 0 : height - 2, 2),
        };
      }, row === 1);
      expect(margin).toEqual({ pastGrid: true, clipped: false });
    }
  });
}

for (const id of ["druid", "bard", "necromancer"]) {
  test(`el visor refleja el reposo y el paso lateral de ${id}`, async ({
    page,
  }) => {
    const game = await preview(page, id, "idle");
    const mirror = page.getByRole("checkbox", { name: "Mirar a la izquierda" });
    for (const action of ["idle", "walk"]) {
      await page
        .getByRole("combobox", { name: "Animación" })
        .selectOption(action);
      await expect(game).toBeVisible();
      await seek(page, 500);
      const reflected = await game.evaluate((canvas: HTMLCanvasElement) => {
        const copy = document.createElement("canvas");
        copy.width = canvas.width;
        copy.height = canvas.height;
        const ctx = copy.getContext("2d")!;
        ctx.translate(copy.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(canvas, 0, 0);
        return copy.toDataURL();
      });
      await mirror.check();
      await expect
        .poll(() =>
          game.evaluate(
            (canvas: HTMLCanvasElement, expected) =>
              canvas.toDataURL() === expected,
            reflected,
          ),
        )
        .toBe(true);
    }
  });
}
