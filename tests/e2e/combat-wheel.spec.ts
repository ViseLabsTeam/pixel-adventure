import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";

// Montamos las dos presentaciones con el mismo reloj, sin esperar que un
// enemigo elija al viajero de la prueba en una campaña real.
async function mount(page: Page, dodge = false) {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: resolve("apps/web"),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { CombatWheel } from "./src/features/combat-wheel";
        const game = { serverNow: 0, players: [{id:"p", name:"Ada"}], enemies: [{id:"e", name:"Selene"}] };
        const wheel = { kind:"${dodge ? "dodge" : "attack"}", ability:"ultimate", playerId:"p", enemyId:"e",
          periodMs:1500, offset:250, startsAt:750, endsAt:6250, chance:29 };
        const root = createRoot(document.querySelector("main"));
        const stop = () => document.querySelector("output").textContent += "!";
        const render = (rejected) => root.render(<>
          <CombatWheel game={game} wheel={wheel} />
          <CombatWheel game={game} wheel={wheel} onStop={stop} rejected={rejected} />
        </>);
        window.addEventListener("reject", () => render(true));
        render(false);
      `,
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "wheel",
  });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
  await page.setContent("<main></main><output></output>");
  for (const file of outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
}

test.use({ hasTouch: true, viewport: { width: 360, height: 640 } });

test("la ruleta espera, gira igual en ambas pantallas y admite un solo toque", async ({
  page,
}) => {
  await mount(page);
  await page.clock.runFor(730);
  await expect(page.locator(".combat-wheel")).toHaveCount(0);
  await page.clock.runFor(120);
  const mini = page.locator(".combat-wheel--mini");
  await expect(mini).toContainText("Ada");
  await expect(mini.locator("button")).toHaveCount(0);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("¡Atacá!");
  await expect(dialog).toContainText("29%");
  const positions = () =>
    page
      .locator(".wheel-pointer")
      .evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).style.transform),
      );
  const before = await positions();
  expect(before[0]).toEqual(before[1]);
  await page.clock.runFor(400);
  const after = await positions();
  expect(after[0]).toEqual(after[1]);
  expect(after[0]).not.toEqual(before[0]);
  const button = page.getByRole("button", { name: "Detener" });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.tap();
  await page.keyboard.press("Space");
  await expect(page.locator("output")).toHaveText("!");
});

test("un esquive admite teclado, rechazo y vencimiento sin enviar otro comando", async ({
  page,
}) => {
  await mount(page, true);
  await page.clock.runFor(1000);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("¡Esquivá!");
  await expect(dialog).toContainText("Golpe fuerte");
  await page.keyboard.press("Space");
  await expect(page.locator("output")).toHaveText("!");
  await page.evaluate(() => window.dispatchEvent(new Event("reject")));
  await expect(dialog.getByRole("button")).toBeEnabled();
  await page.clock.runFor(5500);
  await expect(dialog.getByRole("button")).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(page.locator("output")).toHaveText("!");
});
