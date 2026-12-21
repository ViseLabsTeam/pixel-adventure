import { test, expect } from "@playwright/test";
import { createTable, heroes, stopInGreen } from "./campaign";
test("pantalla compartida, tres clases únicas, inventario y recarga", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const hostContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    host = await hostContext.newPage();
  const errors: string[] = [];
  host.on("pageerror", (e) => errors.push(e.message));
  await host.goto(baseURL!);
  await expect(
    host.getByRole("heading", { name: /Toda aventura/ }),
  ).toBeVisible();
  await host
    .getByRole("button", { name: "Configuración", exact: true })
    .click();
  await host.getByLabel("Reducir movimiento", { exact: true }).check();
  await host.getByRole("button", { name: "Guardar y volver" }).click();
  await host.reload();
  await host
    .getByRole("button", { name: "Configuración", exact: true })
    .click();
  await expect(
    host.getByLabel("Reducir movimiento", { exact: true }),
  ).toBeChecked();
  await host.getByLabel("Reducir movimiento", { exact: true }).uncheck();
  await host.getByRole("button", { name: "Guardar y volver" }).click();
  const master = host.locator(".master-illustration");
  await host.locator("h1").hover();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro2.PNG");
  await host.getByRole("button", { name: "Crear una partida" }).hover();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro.PNG");
  await host.getByRole("button", { name: "Unirse a una partida" }).focus();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro.PNG");
  await host.locator("h1").click();
  await host.locator("h1").hover();
  await expect(master).toHaveAttribute("src", "/assets/maestro/maestro2.PNG");
  await host.screenshot({ path: "artifacts/home-desktop.png", fullPage: true });
  const code = await createTable(host, "turns");
  await expect(
    host.getByRole("heading", { name: "La mesa está servida." }),
  ).toBeVisible();

  const controls = [];
  for (const [index, name] of ["Ada", "Bruno", "Cira"].entries()) {
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      }),
      page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    controls.push({ context, page });
    await page.goto(baseURL + "/#/join/" + code);
    const radios = page.getByRole("radio");
    await expect(radios).toHaveCount(heroes.length);
    await expect(radios).toContainText([...heroes]);
    for (const hero of heroes.slice(0, index)) {
      const taken = page.getByRole("radio", { name: new RegExp("^" + hero) });
      await expect(taken).toContainText("Ocupado");
      await expect(taken).toBeDisabled();
    }
    await page.getByLabel("Nombre del viajero").fill(name);
    await page
      .getByRole("radio", { name: new RegExp("^" + heroes[index]) })
      .click();
    await page.getByRole("button", { name: "Sentarme a la mesa" }).click();
    await expect(
      page.getByText(name + ", tu lugar está reservado."),
    ).toBeVisible();
  }
  await expect(
    host.getByRole("button", { name: "Comenzar la aventura" }),
  ).toBeEnabled();
  await host.screenshot({
    path: "artifacts/lobby-desktop.png",
    fullPage: true,
  });
  await host.getByRole("button", { name: "Comenzar la aventura" }).click();
  await expect(
    host.getByRole("img", { name: /Tablero por casillas/ }),
  ).toBeVisible();
  await expect(host.locator("canvas")).toHaveCount(1);
  await host.setViewportSize({ width: 1366, height: 768 });
  const compactBounds = await host.locator(".board-panel").boundingBox();
  expect(compactBounds!.y).toBe(0);
  expect(compactBounds!.height).toBeGreaterThanOrEqual(767);
  expect(compactBounds!.x).toBe(0);
  expect(compactBounds!.width).toBe(1366);
  expect(compactBounds!.y + compactBounds!.height).toBeLessThanOrEqual(768);
  await host.setViewportSize({ width: 1440, height: 1000 });
  const boardBounds = await host.locator(".board-panel").boundingBox();
  expect(boardBounds!.y + boardBounds!.height).toBeLessThanOrEqual(1000);
  const one = controls[0].page,
    two = controls[1].page;
  await expect(
    one.getByRole("button", { name: /Tirar movimiento/ }),
  ).toBeEnabled();
  await expect(two.locator(".watch-panel")).toContainText("¡Seguís vos!");
  await expect(
    two.getByRole("button", { name: /Tirar movimiento/ }),
  ).toHaveCount(0);
  await expect(
    two.getByRole("button", { name: "Finalizar turno" }),
  ).toBeDisabled();
  await expect(
    one.getByRole("progressbar", { name: "Fe", exact: true }),
  ).toHaveAttribute("aria-valuenow", "100");
  await expect(
    one.getByRole("button", { name: /^Ulti .*300 de recurso/ }),
  ).toBeDisabled();
  // El control dibuja las piezas y la poción, pero el tablero sólo vive en la mesa.
  await expect(one.locator(".game-canvas, canvas:not(.relic)")).toHaveCount(0);
  await expect(one.locator(".inventory canvas.relic")).toHaveCount(4);
  await expect(one.locator(".bag-slot")).toHaveCount(4);
  await expect(one.locator(".equipment-slot")).toHaveCount(6);
  await expect(host.locator(".game-canvas")).toHaveAttribute(
    "data-board-status",
    "ready",
  );
  await expect(host.locator(".game-canvas")).toHaveAttribute(
    "aria-label",
    /Ada: casilla 1,3.*Bruno: casilla 2,4.*Cira: casilla 1,2/,
  );
  const adaId = await host
    .locator('[data-hero="paladin"]')
    .getAttribute("data-player-id");
  await host.evaluate(() => {
    const samples: { kind: string; text: string; sources: string[] }[] = [];
    Object.assign(window, { tableDiceSamples: samples });
    new MutationObserver(() => {
      const card = document.querySelector('[data-testid="table-dice"]');
      if (!card) return;
      const sample = {
        kind: card.getAttribute("data-event-kind") ?? "",
        text: card.textContent ?? "",
        sources: [...card.querySelectorAll("img")].map(
          (image) => image.getAttribute("src") ?? "",
        ),
      };
      if (
        !samples.some(
          (previous) =>
            previous.kind === sample.kind &&
            previous.text === sample.text &&
            previous.sources.join() === sample.sources.join(),
        )
      )
        samples.push(sample);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
  });
  const tableDiceSamples = () =>
    host.evaluate(
      () =>
        (
          window as typeof window & {
            tableDiceSamples: {
              kind: string;
              text: string;
              sources: string[];
            }[];
          }
        ).tableDiceSamples,
    );
  // El control retira el GIF al resolver la tirada. Observar ambas fases
  // desde el clic evita encadenar viajes al navegador dentro del mismo giro.
  const movement = await one.evaluateHandle(() => {
    const trace = {
      visible: false,
      locked: false,
      images: [] as string[],
      result: "",
    };
    const sample = () => {
      const card = document.querySelector(".dice-presentation.movement");
      if (!card) return;
      const images = [...card.querySelectorAll("img")];
      if (images.length && images.every((image) => image.naturalWidth > 0)) {
        trace.images = images.map((image) => image.src);
        trace.locked = !!document.querySelector(
          'button[aria-label="Mover arriba"]:disabled',
        );
        const bounds = card.getBoundingClientRect();
        trace.visible =
          bounds.width > 0 &&
          bounds.height > 0 &&
          bounds.bottom > 0 &&
          bounds.top < innerHeight &&
          bounds.right > 0 &&
          bounds.left < innerWidth;
      }
      if (card.classList.contains("resolved")) {
        trace.result = card.querySelector("strong")!.textContent!;
        observer.disconnect();
        document.removeEventListener("load", sample, true);
      }
    };
    const observer = new MutationObserver(sample);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
    document.addEventListener("load", sample, true);
    return trace;
  });
  await one.getByRole("button", { name: /Tirar movimiento/ }).click();
  await one.screenshot({
    path: "artifacts/dice-roll-mobile.png",
    fullPage: true,
  });
  await expect
    .poll(() => movement.jsonValue())
    .toEqual({
      visible: true,
      locked: true,
      images: [expect.stringMatching(/D6\.gif/)],
      result: expect.stringMatching(/^d6: [1-6]$/),
    });
  await expect
    .poll(async () =>
      (await tableDiceSamples()).some(
        (sample) =>
          sample.kind === "DICE" &&
          sample.text.includes("Ada lanza los dados") &&
          sample.sources.some((source) => source.includes("D6.gif")),
      ),
    )
    .toBe(true);
  await expect
    .poll(async () =>
      (await tableDiceSamples()).some(
        (sample) => sample.kind === "DICE" && /d6:/.test(sample.text),
      ),
    )
    .toBe(true);
  await expect(one.locator(".die-button-label")).toHaveText(/^D6: [1-6]$/);
  const rolled = await one.locator(".die-button-label").innerText();
  expect(rolled.toLowerCase()).toBe((await movement.jsonValue()).result);
  await one.getByRole("button", { name: "Mover izquierda" }).click();
  await expect(
    host.getByRole("img", { name: /Ada: casilla 0,3/ }),
  ).toBeVisible();
  await host.getByRole("button", { name: "Pausar partida" }).click();
  const pause = one.getByRole("dialog", { name: "Partida en pausa" });
  await expect(pause).toBeVisible();
  await one.reload();
  await expect(pause).toBeVisible();
  await expect(pause).toContainText("Esperá a que el anfitrión reanude");
  await expect(one.locator(".die-button-label")).toHaveText(rolled);
  await expect(one.locator(".error-banner")).toHaveCount(0);
  await expect(host.locator('[data-hero="paladin"]')).toHaveAttribute(
    "data-player-id",
    adaId!,
  );
  await expect(host.locator(".game-canvas")).toHaveAttribute(
    "aria-label",
    /Ada: casilla 0,3/,
  );
  await host.getByRole("button", { name: "Reanudar partida" }).click();
  await expect(pause).toBeHidden();
  await one.screenshot({
    path: "artifacts/controller-mobile.png",
    fullPage: true,
  });
  await host.screenshot({
    path: "artifacts/board-desktop.png",
    fullPage: true,
  });
  await one.getByRole("tab", { name: /Inventario/ }).click();
  const boots = one.locator(".equipment-slot-boots");
  await expect(boots).toContainText("Botas de viaje");
  await expect(one.locator(".bag-slot.filled")).toHaveCount(0);
  await boots.click();
  await one
    .getByRole("dialog")
    .getByRole("button", { name: "Confirmar desequipar", exact: true })
    .click();
  await expect(boots).toContainText("Sin equipar");
  await expect(one.locator(".bag-slot.filled")).toHaveText([/Botas de viaje/]);
  await one.getByRole("tab", { name: "Personaje" }).click();
  // En sala se pasa automáticamente al siguiente viajero al usar la acción.
  await expect(one.locator(".watch-panel")).toBeVisible();
  await expect(
    one.getByRole("button", { name: "Finalizar turno" }),
  ).toBeDisabled();
  await expect(
    two.getByRole("button", { name: /Tirar movimiento/ }),
  ).toBeEnabled();
  await two.getByRole("button", { name: /Tirar movimiento/ }).click();
  for (const [direction, y] of [
    ["derecha", 4],
    ["arriba", 3],
  ] as const) {
    const move = two.getByRole("button", { name: "Mover " + direction });
    await expect(move).toBeEnabled();
    await move.click();
    await expect(host.locator(".game-canvas")).toHaveAttribute(
      "aria-label",
      new RegExp("Bruno: casilla 3," + y),
    );
  }
  await two.getByRole("button", { name: /^Especial · Corte furioso/ }).click();
  // El primer tanque cubre la casilla central (4,3), junto a Bruno.
  const front = two.locator(".target-list button").first();
  await expect(front).toHaveText(/^Centinela (del umbral|de granito)/);
  const enemyName = await front
    .locator("span")
    .first()
    .evaluate((label) => label.firstChild!.textContent!);
  await front.click();
  await expect(front).toHaveAttribute("aria-pressed", "true");
  const targetLife = front.locator("small");
  const armored = await targetLife
    .getByRole("img", { name: /^Élite Acorazado/ })
    .isVisible();
  const before = (await targetLife.textContent())!;
  const hp = Number(before.match(/(\d+)\/\d+ vida/)![1]);
  expect(hp).toBeGreaterThan(0);
  const attack = two.getByRole("button", {
    name: "Tirar D20 y D6 para Corte furioso",
  });
  await expect(attack).toBeEnabled();
  await attack.click();
  await expect(
    two.getByRole("dialog", { name: "¡Atacá! " + enemyName, exact: true }),
  ).toBeVisible();
  const order = await two.evaluateHandle(
    ({ initialHp, enemyName }) => {
      const trace = {
        result: "",
        resultAt: null as number | null,
        healthAt: null as number | null,
        hp: initialHp,
      };
      new MutationObserver(() => {
        const dice = document.querySelector(
          ".dice-presentation.resolved strong",
        );
        if (trace.resultAt === null && dice?.textContent?.includes("d20:")) {
          trace.result = dice.textContent;
          trace.resultAt = performance.now();
        }
        const targets = document.querySelector(".target-list");
        if (!targets || trace.healthAt !== null) return;
        // Si el golpe es letal desaparece el objetivo, y el control puede
        // seleccionar automáticamente otro enemigo.
        const target = [...targets.querySelectorAll("button")].find(
          (button) =>
            button.querySelector("span")?.firstChild?.textContent === enemyName,
        );
        const life = target
          ?.querySelector("small")
          ?.textContent?.match(/(\d+)\/\d+ vida/);
        trace.hp = life ? Number(life[1]) : 0;
        if (trace.hp !== initialHp) trace.healthAt = performance.now();
      }).observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
      });
      return trace;
    },
    { initialHp: hp, enemyName },
  );
  const started = Date.now();
  await stopInGreen(two);
  await expect(two.locator(".dice-presentation img")).toHaveCount(2);
  await expect(targetLife).toHaveText(before);
  await expect(
    two.getByRole("button", { name: "Finalizar turno" }),
  ).toBeDisabled();
  await expect
    .poll(async () =>
      (await tableDiceSamples()).some(
        (sample) =>
          sample.kind === "ATTACK_D6" &&
          sample.text.includes("Bruno lanza los dados") &&
          sample.sources.some((source) => source.includes("D20.gif")) &&
          sample.sources.some((source) => source.includes("D6.gif")),
      ),
    )
    .toBe(true);
  await expect
    .poll(() => order.evaluate((trace) => trace.result))
    .toMatch(/d20: \d+ · d6: [1-6]/);
  const { result } = await order.jsonValue();
  const [, d20, d6, damage] = result
    .match(/d20: (\d+) · d6: (\d+) · (\d+) de daño final/)!
    .map(Number);
  // Primer Corte furioso con vida completa, espada inicial (+2) y sin
  // flanqueo. Acorazado añade 4 a la defensa del centinela sorteado.
  const multiplier = 1 + Math.floor((d6 - 1) / 2) * 0.25;
  const defense = enemyName.includes("granito") ? 4 : 2;
  const expected =
    Math.floor(d20 * 1.5 * multiplier) + 2 - defense - (armored ? 4 : 0);
  expect(damage).toBe(Math.max(0, expected));
  await host.screenshot({ path: "artifacts/attack-desktop.png" });
  await expect
    .poll(async () =>
      (await tableDiceSamples()).some(
        (sample) => sample.kind === "ATTACK_D6" && sample.text.includes(result),
      ),
    )
    .toBe(true);
  await expect(
    controls[2].page.getByRole("button", { name: /Tirar movimiento/ }),
  ).toBeEnabled();
  expect(Date.now() - started).toBeGreaterThanOrEqual(8000);
  for (const view of [
    two.locator(".character-card"),
    host.locator('[data-hero="warrior"]'),
  ])
    await expect(
      view.getByRole("progressbar", { name: "Furia", exact: true }),
    ).toHaveAttribute("aria-valuenow", "0");
  const { resultAt, healthAt, hp: after } = await order.jsonValue();
  expect(resultAt).not.toBeNull();
  if (damage > 0) {
    expect(healthAt).not.toBeNull();
    expect(healthAt! - resultAt!).toBeGreaterThanOrEqual(500);
  } else expect(healthAt).toBeNull();
  expect(after).toBe(Math.max(0, hp - damage));
  await expect(one.locator("body")).toHaveJSProperty("scrollWidth", 390);
  expect(errors).toEqual([]);
  for (const c of controls) await c.context.close();
  await hostContext.close();
});
