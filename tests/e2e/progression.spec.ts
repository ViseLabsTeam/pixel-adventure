import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// Solo para la pila efímera de pruebas. Se salta la pelea inicial para
// comprobar la transición con dos controles conectados al servidor real.
const container = process.env.UMBRAL_TEST_CONTAINER;
function firstTreasure(code: string) {
  if (
    !container ||
    !/^umbral-check-[0-9a-f]{7}-db$/.test(container) ||
    !/^[A-Z0-9]{6}$/.test(code)
  )
    throw new Error("Se requiere una mesa aislada");
  const query = (input: string) =>
    execFileSync(
      "docker",
      [
        "exec",
        "-i",
        container,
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
  const game = JSON.parse(
    query(`SELECT snapshot FROM campaigns WHERE code='${code}'`),
  );
  expect(game.plan).toBeDefined();
  delete game.plan;
  game.activePlayerId = null;
  game.turnDeadlineAt = null;
  game.turnRemainingMs = 0;
  game.dungeon.treasure = true;
  for (const enemy of game.enemies) enemy.hp = 0;
  game.roadStop = { kind: "merchant", deals: [], discovery: "crypt" };
  const data = Buffer.from(JSON.stringify(game)).toString("base64");
  expect(
    query(
      `UPDATE campaigns SET snapshot=convert_from(decode('${data}','base64'),'utf8')::jsonb WHERE code='${code}' AND revision=${Number(game.revision)}`,
    ),
  ).toContain("UPDATE 1");
}
test("la Cripta se revela al cerrar el Consejo y cada control conserva su reliquia", async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(
    !container || baseURL !== "http://127.0.0.1:18988",
    "Requiere PostgreSQL efímero y demo de prueba",
  );
  test.setTimeout(130000);
  const phones: Page[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Crear una partida" }).click();
    const code = (await page.getByTestId("room-code").innerText()).trim();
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
    await page.getByRole("button", { name: "Comenzar la aventura" }).click();
    await expect(phones[0].locator(".plan-status")).toBeVisible();
    firstTreasure(code);
    await Promise.all([page, ...phones].map((p) => p.reload()));
    for (const phone of phones) {
      await phone.locator(".vault-open").tap({ timeout: 30000 });
      const vote = phone.getByRole("button", { name: "Votar en contra" });
      await expect(vote).toBeVisible({ timeout: 25000 });
      await expect(phone.locator(".chamber-door")).toHaveCount(0);
      await vote.tap();
      await expect(vote).toHaveCount(0);
    }
    await expect(page.locator(".chamber-banner")).toContainText(
      "Cripta de los ecos",
    );
    await expect(
      page.locator(".host-reaction[data-source='council']"),
    ).toContainText("El Anfitrión");
    for (const phone of phones)
      await expect(phone.locator(".host-reaction")).toHaveCount(0);
    await page.screenshot({
      path: "artifacts/progress-table.png",
      animations: "disabled",
    });
    for (const [i, phone] of phones.entries()) {
      await phone.locator(".chamber-door").tap();
      await phone.locator(".chamber-option").nth(i).tap();
      await expect(
        phone.getByRole("button", { name: "Confirmar reliquia" }),
      ).toBeInViewport({ ratio: 0.99 });
      await expect(
        phone.getByRole("button", { name: "Salir de la sala" }),
      ).toBeInViewport({ ratio: 0.99 });
      expect(
        await phone
          .locator(".chamber-dialog")
          .evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await phone.screenshot({
        path: i ? "artifacts/crypt-small.png" : "artifacts/crypt.png",
      });
      await phone.getByRole("button", { name: "Confirmar reliquia" }).tap();
      const saved = i ? "Escudo de piedra" : "Botas del errante";
      await expect(phone.locator(".keepsake").first()).toContainText(saved);
      await phone.reload();
      await expect(phone.locator(".keepsake").first()).toContainText(saved);
      await expect(phone.locator(".chamber-door")).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(phones.map((p) => p.close()));
  }
});
