import { expect, test } from "@playwright/test";

test("el guerrero conserva la silueta y muestra los efectos de cada ataque en el destino", async ({
  page,
}) => {
  await page.goto("/animaciones?personaje=warrior");
  const action = page.getByRole("combobox", { name: "Animación" });
  const time = page.getByRole("slider", { name: "Tiempo" });
  const effects = page.getByRole("checkbox", { name: /Efectos/ });
  const reference = page.getByLabel("Animación original", { exact: true });
  const game = page.getByLabel("Animación en juego", { exact: true });
  await expect(page.getByRole("combobox", { name: "Personaje" })).toHaveValue(
    "warrior",
  );
  await expect(action).toHaveValue("basic");

  async function pauseAction(name: string) {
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

  for (const movement of ["idle", "walk", "walkUp", "walkDown"]) {
    await test.step(movement, async () => {
      await pauseAction(movement);
      await expect(effects).toBeHidden();
      for (const ms of [0, 780]) {
        await seek(ms);
        const result = await page.evaluate(() => {
          const read = (label: string) => {
            const canvas = document.querySelector<HTMLCanvasElement>(
              `canvas[aria-label="${label}"]`,
            )!;
            return canvas
              .getContext("2d")!
              .getImageData(0, 0, canvas.width, canvas.height);
          };
          const original = read("Animación original");
          const inGame = read("Animación en juego");
          const a = original.data,
            b = inGame.data;
          let maskChanges = 0,
            litPixels = 0;
          for (let i = 0; i < a.length; i += 4) {
            const opaque = a[i + 3] > 127;
            const stillOpaque = b[i + 3] > 127;
            if (opaque !== stillOpaque) maskChanges++;
            else if (
              opaque &&
              (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])
            )
              litPixels++;
          }
          return {
            sameSize:
              original.width === inGame.width &&
              original.height === inGame.height,
            maskChanges,
            litPixels,
          };
        });
        expect(result.sameSize).toBe(true);
        expect(result.maskChanges, `Silueta a ${ms} ms`).toBe(0);
        expect(result.litPixels, `Iluminación a ${ms} ms`).toBeGreaterThan(0);
      }
    });
  }

  async function chargeSilhouette() {
    await effects.uncheck();
    await seek(Math.round(Number(await time.getAttribute("max")) * 0.3));
    return game.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      const opaque = [];
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 127) opaque.push(i);
      }
      return opaque;
    });
  }

  let cut: number[] = [];
  for (const [attack, col, row] of [
    ["basic", 6, 3],
    ["special", 5, 2],
    ["ultimate", 6, 3],
  ] as const) {
    await test.step(attack, async () => {
      await pauseAction(attack);
      await expect(
        page.getByRole("button", { name: "Destino 6, 4", exact: true }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "Destino 7, 3", exact: true }),
      ).toBeDisabled();
      const cell = page.getByRole("button", {
        name: `Destino ${col}, ${row}`,
        exact: true,
      });
      await cell.click();
      await expect(cell).toHaveAttribute("aria-pressed", "true");
      await expect(effects).toBeChecked();
      const impact = Math.ceil(Number(await time.getAttribute("max")) * 0.55);
      expect(impact).toBeGreaterThan(0);
      const atImpact = async () => {
        await seek(impact);
        return {
          reference: await reference.evaluate((canvas: HTMLCanvasElement) =>
            canvas.toDataURL(),
          ),
          target: await game.evaluate(
            (canvas: HTMLCanvasElement, [x, y]) => {
              const context = canvas.getContext("2d")!;
              return Array.from(context.getImageData(x - 3, y - 3, 7, 7).data);
            },
            [70 * col - 35, 70 * row - 35],
          ),
        };
      };
      const enabled = await atImpact();
      await effects.uncheck();
      const disabled = await atImpact();
      expect(disabled.reference === enabled.reference).toBe(true);
      expect(disabled.target).not.toEqual(enabled.target);
      if (attack === "basic") cut = await chargeSilhouette();
    });
  }

  await test.step("la carga de la ulti tiene una silueta propia sin efectos", async () => {
    const charge = await chargeSilhouette();
    expect(cut.length).toBeGreaterThan(0);
    expect(charge.length).toBeGreaterThan(0);
    expect(charge).not.toEqual(cut);
  });

  await test.step("el guerrero mantiene los pies en el suelo durante la carga de la ulti", async () => {
    await expect(effects).not.toBeChecked();
    for (let ms = 3100; ms <= 4100; ms += 100) {
      await seek(ms);
      const footY = await game.evaluate((canvas: HTMLCanvasElement) => {
        const { data, width } = canvas
          .getContext("2d")!
          .getImageData(315 - 12, 0, 12 + 32 + 1, canvas.height);
        for (let i = data.length - 1; i >= 3; i -= 4) {
          if (data[i] > 127) return Math.floor(i / (width * 4));
        }
        return -1;
      });
      expect(
        Math.abs(footY - (175 + 25)),
        `Pies a ${ms} ms en y=${footY}`,
      ).toBeLessThanOrEqual(4);
    }
  });

  await test.step("la espada desciende, se clava en el suelo y vuelve a la guardia sin efectos", async () => {
    await expect(effects).not.toBeChecked();
    await expect(
      page.getByRole("button", { name: "Destino 6, 3", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    async function checkMotion(phase: string, samples: number[]) {
      const poses = new Set<string>();
      for (const ms of samples) {
        await seek(ms);
        const mask = await game.evaluate((canvas: HTMLCanvasElement) => {
          const { data } = canvas
            .getContext("2d")!
            .getImageData(255, 10, 120, 185);
          let silhouette = "";
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] > 127) silhouette += i + ",";
          }
          return silhouette;
        });
        expect(mask.length, `Silueta a ${ms} ms`).toBeGreaterThan(0);
        poses.add(mask);
      }
      expect(poses.size, phase).toBeGreaterThanOrEqual(3);
    }
    await checkMotion("Descenso", [3400, 3475, 3550, 3625, 3700]);
    await seek(4050);
    const contact = await game.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const x = 315 + 3,
        y = 199;
      const floor = ctx.getImageData(x - 4, y, 9, 1).data;
      let crack = false;
      for (let i = 0; i < floor.length; i += 4) {
        if (
          floor[i + 3] > 127 &&
          Math.max(floor[i], floor[i + 1], floor[i + 2]) < 100
        )
          crack = true;
      }
      const { data } = ctx.getImageData(x - 2, y - 12, 5, 12);
      let bladeRows = 0;
      for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 5; col++) {
          const i = 4 * (5 * row + col);
          if (
            data[i + 3] > 127 &&
            Math.min(data[i], data[i + 1], data[i + 2]) > 125
          ) {
            bladeRows++;
            break;
          }
        }
      }
      return { tip: floor[4 * 4 + 3] > 127, crack, bladeRows };
    });
    expect(contact.tip).toBe(true);
    expect(contact.crack).toBe(true);
    expect(contact.bladeRows).toBeGreaterThanOrEqual(8);
    await checkMotion("Recuperación", [4690, 4850, 5010, 5170, 5330]);
  });

  await effects.check();
  const impact = Math.ceil(Number(await time.getAttribute("max")) * 0.55);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    await test.step(`la ulti impacta en ${5 + dx}, ${3 + dy} sin destello opuesto`, async () => {
      await page
        .getByRole("button", {
          name: `Destino ${5 + dx}, ${3 + dy}`,
          exact: true,
        })
        .click();
      await seek(impact);
      const flash = await game.evaluate(
        (canvas: HTMLCanvasElement, [x, y]) => {
          const ctx = canvas.getContext("2d")!;
          // El centro blanco del impacto se distingue del calor del propio guerrero.
          function brightCore(sign: number) {
            const { data } = ctx.getImageData(
              canvas.width / 2 + sign * x - 1,
              canvas.height / 2 + sign * y - 1,
              3,
              3,
            );
            for (let i = 0; i < data.length; i += 4) {
              if (
                data[i] < 240 ||
                data[i + 1] < 240 ||
                data[i + 2] < 220 ||
                data[i + 3] < 240
              )
                return false;
            }
            return true;
          }
          return { target: brightCore(1), opposite: brightCore(-1) };
        },
        [70 * dx, 70 * dy],
      );
      expect(flash).toEqual({ target: true, opposite: false });
      for (const ms of [3260, 4650, 5100]) {
        await seek(ms);
        const { clearBorder, firePixels } = await game.evaluate(
          (canvas: HTMLCanvasElement, [dx, dy]) => {
            const { width, height } = canvas;
            const ctx = canvas.getContext("2d")!;
            const transparent = (x: number, y: number, w: number, h: number) =>
              ctx
                .getImageData(x, y, w, h)
                .data.every((value, i) => i % 4 !== 3 || value === 0);
            const clearBorder =
              transparent(0, 0, width, 4) &&
              transparent(0, height - 4, width, 4) &&
              transparent(0, 0, 4, height) &&
              transparent(width - 4, 0, 4, height);
            const { data } = ctx.getImageData(
              width / 2 + dx - 35,
              height / 2 + dy - 35,
              70,
              70,
            );
            let firePixels = 0;
            for (let i = 0; i < data.length; i += 4) {
              if (
                data[i] > 210 &&
                data[i + 1] > 70 &&
                data[i + 1] > data[i + 2] + 25 &&
                data[i + 3] > 100
              )
                firePixels++;
            }
            return { clearBorder, firePixels };
          },
          [70 * dx, 70 * dy],
        );
        expect(clearBorder, `Margen transparente a ${ms} ms`).toBe(true);
        if (ms === 4650)
          expect(firePixels, "Fuego en la casilla elegida").toBeGreaterThan(10);
      }
    });
  }
});
