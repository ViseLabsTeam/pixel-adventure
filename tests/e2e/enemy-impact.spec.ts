import { expect, test } from "@playwright/test";
import { createTable, joinTable } from "./campaign";

test("el ataque enemigo muestra el resultado antes de cambiar la vida", async ({
  browser,
  page: host,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const paladin = await browser.newPage();
  const warrior = await browser.newPage();
  const errors: string[] = [];
  for (const page of [host, paladin, warrior])
    page.on("pageerror", (error) => errors.push(error.message));
  try {
    await host.goto("/");
    const code = await createTable(host, "turns");
    const url = baseURL + "/#/join/" + code;
    await joinTable(paladin, url, "Ada", "Paladín");
    await joinTable(warrior, url, "Bruno", "Guerrero");
    await host.getByRole("button", { name: "Comenzar la aventura" }).click();
    const board = host.locator(".game-canvas");
    await expect(board).toHaveAttribute(
      "aria-label",
      /Ronda 1.*Ada: casilla 1,3.*Bruno: casilla 2,4/,
    );
    const first = paladin.getByRole("button", { name: "Finalizar turno" });
    const second = warrior.getByRole("button", { name: "Finalizar turno" });
    await expect(first).toBeEnabled();
    await first.click();
    await expect(second).toBeEnabled();
    await expect(board).toHaveAttribute("data-board-status", "ready");

    // Sin mover a nadie, al cerrar la primera ronda sólo llega el segundo
    // arquero. Observamos ambas barras antes de dar paso a los enemigos.
    const trace = await host.evaluateHandle(() => {
      const life = () =>
        Object.fromEntries(
          [...document.querySelectorAll<HTMLElement>("[data-player-id]")].map(
            (card) => [
              card.dataset.playerId!,
              Number(
                card
                  .querySelector(".health-track")!
                  .getAttribute("aria-valuenow"),
              ),
            ],
          ),
        );
      const before = life();
      const order = {
        before,
        resultAt: null as number | null,
        healthAt: null as number | null,
        actor: "",
        dice: [] as string[],
        result: "",
      };
      const observe = () => {
        const roll = document.querySelector('[data-testid="table-dice"]');
        if (roll) {
          order.actor = roll.querySelector(
            ".table-dice-content > strong",
          )!.textContent!;
          const dice = [...roll.querySelectorAll(".die-art")].map(
            (die) => die.getAttribute("data-sides")!,
          );
          if (dice.length) order.dice = dice;
        }
        const result = document.querySelector(".event-log")?.textContent ?? "";
        if (
          order.resultAt === null &&
          /inflige|esquiva el ataque|falla su ataque/.test(result)
        ) {
          order.resultAt = performance.now();
          order.result = result;
        }
        const current = life();
        if (
          order.healthAt === null &&
          Object.keys(before).some((id) => current[id] !== before[id])
        )
          order.healthAt = performance.now();
      };
      new MutationObserver(observe).observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["aria-valuenow"],
      });
      return { order, life };
    });
    await second.click();
    const wheel = host.locator(".combat-wheel--mini .wheel-heading");
    await expect(wheel).toContainText("Goblin arquero · 2");
    const name = await wheel.locator("strong").innerText();
    expect(["Ada", "Bruno"]).toContain(name);
    const phone = name === "Ada" ? paladin : warrior;
    const victim = host
      .locator("[data-player-id]")
      .filter({ has: host.getByRole("heading", { name, exact: true }) });
    const id = (await victim.getAttribute("data-player-id"))!;
    await expect(
      phone.getByRole("dialog", { name: /Esquivá.*Goblin arquero · 2/ }),
    ).toBeVisible();
    // Dejar vencer el esquive produce un ataque real, incluso si la armadura lo bloquea.
    await expect(board).toHaveAttribute("aria-label", /Ronda 2/, {
      timeout: 30_000,
    });
    await expect(first).toBeEnabled({ timeout: 30_000 });
    const { before, actor, dice, healthAt, resultAt, result, after } =
      await trace.evaluate(({ order, life }) => ({
        ...order,
        after: life(),
      }));
    expect(actor).toBe("Goblin arquero · 2 lanza los dados");
    expect(dice).toEqual(["20", "6"]);
    expect(resultAt).not.toBeNull();
    expect(before[id]).toBeGreaterThan(0);
    const hit = result.match(
      /Goblin arquero · 2 inflige (\d+) a (Ada|Bruno)\./,
    );
    expect(hit?.[2]).toBe(name);
    const damage = Number(hit![1]);
    expect(result).toMatch(/DADOS · \d+ \+ [1-6]/);
    expect(after).toEqual({ ...before, [id]: before[id] - damage });
    if (damage > 0) {
      expect(healthAt).not.toBeNull();
      expect(healthAt! - resultAt!).toBeGreaterThanOrEqual(500);
    } else expect(healthAt).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all([paladin.close(), warrior.close()]);
  }
});
