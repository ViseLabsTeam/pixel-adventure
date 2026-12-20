import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { require as loadFixture } from "tsx/cjs/api";
import type { Game } from "../../packages/core/src/index";

const isolatedURL = "http://127.0.0.1:18988";
const container = process.env.UMBRAL_TEST_CONTAINER;

// Solo se cambian las instantáneas de la mesa temporal de esta prueba.
// Las compras, la votación y la derrota se resuelven mediante los controles.
function temporaryTable(code: string) {
  if (
    process.env.DEMO_URL !== isolatedURL ||
    !container ||
    !/^umbral-check-[0-9a-f]{7}-db$/.test(container) ||
    !/^[A-Z0-9]{6}$/.test(code)
  )
    throw new Error("La prueba del Abismo requiere la pila efímera.");
  const db = container;
  const query = (input: string) =>
    execFileSync(
      "docker",
      [
        "exec",
        "-i",
        db,
        "psql",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        "umbral",
        "-d",
        "umbral_test",
        "-At",
      ],
      { input, encoding: "utf8" },
    );
  const { prototype }: typeof import("../../packages/content/src/prototype") =
    loadFixture("../../packages/content/src/prototype.ts", import.meta.url);
  const {
    clearRoom,
    prepareWave,
  }: typeof import("../../packages/core/src/dungeon") = loadFixture(
    "../../packages/core/src/dungeon.ts",
    import.meta.url,
  );
  const { waveCleared }: typeof import("../../packages/core/src/abyss") =
    loadFixture("../../packages/core/src/abyss.ts", import.meta.url);
  const {
    planView,
    validateStage,
    validateCombat,
  }: typeof import("../../packages/core/src/index") = loadFixture(
    "../../packages/core/src/index.ts",
    import.meta.url,
  );

  function read(): Game {
    const g: Game = JSON.parse(
      query(`SELECT snapshot FROM campaigns WHERE code='${code}'`),
    );
    expect(g.abyss).toBeDefined();
    expect(g.dungeon?.challenge).toBe("hardcore");
    return g;
  }
  function save(g: Game) {
    validateStage(g, prototype);
    validateCombat(g, prototype);
    const data = Buffer.from(JSON.stringify(g)).toString("base64");
    expect(
      query(
        `UPDATE campaigns SET snapshot=convert_from(decode('${data}','base64'),'utf8')::jsonb WHERE code='${code}' AND revision=${Number(g.revision)}`,
      ),
    ).toContain("UPDATE 1");
  }
  function cleared(wave: 3 | 10) {
    const game = read();
    expect(game.abyss?.wave).toBe(wave === 3 ? 1 : 4);
    delete game.plan;
    game.abyss!.wave = wave;
    prepareWave(game, prototype);
    for (const enemy of game.enemies) enemy.hp = 0;
    for (const player of game.players) player.coins = wave - 1;
    clearRoom(game);
    waveCleared(game);
    save(game);
  }
  function trap() {
    const game = read();
    expect(game.abyss?.wave).toBe(11);
    expect(game.abyss?.curses.fury).toBe(1);
    const hero = game.players[0];
    const target = planView(game, hero.id)?.options.find(
      (p) =>
        p.x >= 2 &&
        p.x < game.map.width - 1 &&
        (p.x !== hero.x || p.y !== hero.y),
    );
    if (!target || !game.plan) throw new Error("Falta un destino de prueba");
    const { x, y } = target;
    hero.hp = 1;
    if (!game.plan.traps.some((p) => p.x === x && p.y === y))
      game.plan.traps[0] = { x, y };
    save(game);
    return String.fromCharCode(65 + x) + (y + 1);
  }
  return { read, cleared, trap };
}

test("la compañía descansa, vota y registra su caída en el Abismo", async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(
    !container || baseURL !== isolatedURL,
    "Requiere PostgreSQL efímero y demo de prueba",
  );
  test.setTimeout(180000);
  const errors: string[] = [];
  const phones: Page[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (screen: Page, name: string) =>
    screen.screenshot({
      path: "artifacts/abyss-" + name + ".png",
      fullPage: true,
      animations: "disabled",
    });
  try {
    await page.goto("/");
    const mode = page.getByRole("button", {
      name: "El Abismo Eterno",
      exact: true,
    });
    await mode.click();
    await expect(mode).toHaveAttribute("aria-pressed", "true");
    await page.locator(".challenge-option[data-challenge='hardcore']").click();
    await shot(page, "home");
    await page.getByRole("button", { name: "Crear una partida" }).click();
    await expect(
      page.getByRole("heading", { name: "El Abismo Eterno", exact: true }),
    ).toBeVisible();
    const code = (await page.getByTestId("room-code").innerText()).trim();
    const table = temporaryTable(code);
    for (const [name, hero, width, height] of [
      ["Sol", "Arquera", 390, 844],
      ["Luna", "Mago", 320, 568],
    ] as const) {
      const phone = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
      });
      phones.push(phone);
      phone.on("pageerror", (e) => errors.push(e.message));
      await phone.goto(baseURL + "/#/join/" + code);
      await phone.getByRole("radio", { name: new RegExp(hero) }).tap();
      await phone.getByLabel("Nombre del viajero").fill(name);
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).tap();
      await expect(phone.getByText(/tu lugar está reservado/)).toBeVisible();
    }
    const [archer, mage] = phones;
    const screens = [page, ...phones];
    const atWave = async (n: number) => {
      await Promise.all(
        screens.map((p) =>
          expect(p.locator(".abyss-wave").first()).toContainText("Oleada " + n),
        ),
      );
    };
    const visit = async (n: 3 | 10) => {
      table.cleared(n);
      await Promise.all(
        screens.map(async (p) => {
          await p.reload();
          await expect(p.locator(`.abyss-stop[data-wave='${n}']`)).toBeVisible({
            timeout: 30000,
          });
          expect(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
        }),
      );
    };
    const advance = async (n: number) => {
      await Promise.all(
        phones.map((p) => p.locator(".abyss-next").tap({ timeout: 20000 })),
      );
      await atWave(n);
    };
    await page.getByRole("button", { name: "Comenzar la aventura" }).click();
    await atWave(1);
    await expect(mage.locator(".plan-commit")).toBeEnabled();
    await visit(3);
    await shot(page, "camp");
    await shot(mage, "phone");
    const weapon = archer.locator("[data-service='weapon']");
    await weapon.tap();
    await expect(weapon).toContainText("Hecho");
    await expect(weapon).toBeDisabled();
    expect(table.read().players[0].coins).toBe(0);
    await advance(4);
    const hero = table.read().players[0];
    expect(hero.rune).toBe(hero.equipment.weapon);
    await visit(10);
    await shot(archer, "vote");
    const fury = archer.locator("[data-curse='fury']");
    await fury.tap();
    await expect(fury).toHaveAttribute("aria-pressed", "true");
    await expect(archer.locator(".abyss-next")).toBeDisabled();
    await mage.locator("[data-curse='fury']").tap();
    await advance(11);
    // La trampa es privada. Se comprueba su efecto mediante una orden normal.
    const cell = table.trap();
    await archer
      .getByRole("button", { name: new RegExp("^" + cell + " ") })
      .tap();
    await Promise.all(phones.map((p) => p.locator(".plan-commit").tap()));
    await Promise.all(
      screens.map((p) =>
        expect(p.locator(".abyss-best")).toHaveText("10", { timeout: 35000 }),
      ),
    );
    await expect(
      page.locator('.abyss-ledger [data-mine="true"]'),
    ).toContainText("10 oleadas");
    await shot(page, "ranking");
    await page.reload();
    await expect(page.locator(".abyss-best")).toHaveText("10");
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(phones.map((phone) => phone.close()));
  }
});
