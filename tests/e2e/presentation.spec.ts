import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { resolve as path } from "node:path";
import { require as loadFixture } from "tsx/cjs/api";

// Dos instantáneas sintéticas permiten repetir un crítico letal sin forzar
// tiradas ni modificar datos del servidor. Solo se sustituye el JS en la
// página de prueba. Los estilos de producción y las imágenes los sirve la demo.
test("la mesa presenta una ejecución y la victoria respeta movimiento reducido", async ({
  page,
}) => {
  test.setTimeout(100000);
  // El cargador TS del proyecto resuelve también los JSON del catálogo.
  const { prototype }: typeof import("../../packages/content/src/prototype") =
    loadFixture("../../packages/content/src/prototype.ts", import.meta.url);
  const {
    addPlayer,
    createGame,
    enableDungeon,
    resolve,
  }: typeof import("../../packages/core/src/index") = loadFixture(
    "../../packages/core/src/index.ts",
    import.meta.url,
  );
  let game = createGame("demo", "ABC234", prototype);
  enableDungeon(game, prototype, 1);
  game = addPlayer(game, "a", "Sol", "warrior", prototype);
  game = addPlayer(game, "b", "Luna", "mage", prototype);
  game = resolve(game, null, { type: "START" }, prototype, () => 1, 1000);
  const [hero] = game.players;
  const [enemy] = game.enemies;
  const initial = {
    id: game.id,
    revision: game.revision,
    status: "ACTIVE",
    round: 4,
    stage: 1,
    map: game.map,
    players: game.players,
    dungeon: game.dungeon,
    enemies: [{ ...enemy, x: hero.x, y: hero.y - 1, hp: 5 }],
    activePlayerId: hero.id,
    events: [],
    chests: [],
    interactables: [],
    zones: [],
    items: {},
    onlinePlayerIds: [],
    animationPending: false,
  };
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const { outputFiles } = await build({
    stdin: {
      loader: "tsx",
      resolveDir: path("apps/web"),
      contents: `
      import { createRoot } from "react-dom/client";
      import GameBoard from "./src/board/game-board";
      import {GameOver} from "./src/features/game-over";
      import {playScore,stopScore} from "./src/ui/table-sound-music";
      // Compara las tres mezclas sobre el mismo compás, sin activar altavoces.
      window.compareMusic = async () => {
        const render=async (tension) => {
          const ctx = new OfflineAudioContext(1,32000,16000);
          playScore(ctx,"ruins",1,tension);
          const samples = (await ctx.startRendering()).getChannelData(0);
          stopScore();
          return samples;
        };
        const base=await render("steady"), pulse=await render("wounded"), rush=await render("critical");
        const peak=(a,b)=>a.reduce((value,s,i)=>Math.max(value,Math.abs(s-(b?.[i]??0))),0);
        return [peak(base),peak(base,pulse),peak(pulse,rush),peak(rush)];
      };
      const root=createRoot(document.getElementById("root"));
      const game=${JSON.stringify(initial)};
      const prefs={reducedMotion:false,grid:true,cameraMode:"cinematic",tableSound:false,volume:0};
      function board(view){
        root.render(<div className="app table-mode"><GameBoard game={view} preferences={prefs} onAnimationComplete={()=>{}} onFinalStrike={()=>{}} /></div>);
      }
      board(game);
      window.strike=()=>board({...game,revision:game.revision+1,enemies:[{...game.enemies[0],hp:0}],events:[{
        kind:"ATTACK",ability:"basic",id:"fixture",text:"Crítico",outcome:"critical",
        actorId:game.players[0].id,targetId:game.enemies[0].id,amount:5
      }]});
      window.victory=()=>root.render(<div className="app"><GameOver game={{...game,status:"WON",players:game.players.map((p,i)=>({...p,battleStats:{...p.battleStats,damageDealt:i?40:120,counters:3,kills:6,healing:30}}))}} onHome={()=>{}} /></div>);
    `,
    },
    loader: { ".css": "empty" },
    jsx: "automatic",
    format: "esm",
    define: { "process.env.NODE_ENV": '"production"' },
    bundle: true,
    write: false,
    minify: true,
  });
  await page.route("**/assets/index-*.js", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: Buffer.from(outputFiles[0].contents),
    }),
  );
  await page.goto("/");
  await page.addStyleTag({
    content:
      ".game-canvas{position:fixed!important; inset:0!important; width:100vw!important;height:100vh!important}",
  });
  const board = page.locator(".game-canvas");
  expect(errors).toEqual([]);
  await expect(board).toHaveAttribute("data-board-status", "ready", {
    timeout: 30000,
  });
  await page.evaluate("window.strike()");
  await expect(board).toHaveAttribute("data-impact-target-id", enemy.id);
  await page.waitForTimeout(365);
  await page.screenshot({ path: "artifacts/critical-finish.png" });
  await expect(board).not.toHaveAttribute("data-impact-target-id", enemy.id);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const pause = await page.addStyleTag({
    content:
      ".result-roll,.result-final,.result-share,.honor-roll summary svg { animation-play-state:paused!important }",
  });
  await page.evaluate("window.victory()");
  const totals = page.locator(".party-totals");
  await expect(totals.locator(".result-final").first()).toHaveText("160");
  await expect(
    totals.locator(".result-share").first().locator("span"),
  ).toHaveCount(2);
  const animations = () =>
    page
      .locator(".game-over")
      .evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .map((a) => (a as CSSAnimation).animationName),
      );
  await expect
    .poll(animations)
    .toEqual(
      expect.arrayContaining(["count-score", "unfurl-score", "award-seal"]),
    );
  await pause.evaluate((el) => {
    el.parentNode?.removeChild(el);
  });
  await expect(totals.locator(".result-final").last()).toHaveCSS(
    "opacity",
    "1",
  );
  await page.screenshot({ path: "artifacts/celebration.png", fullPage: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(totals.locator(".result-roll").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.screenshot({
    path: "artifacts/celebration-mobile.png",
    fullPage: true,
  });
  const peaks = await page.evaluate<number[]>("window.compareMusic()");
  for (const peak of peaks) {
    expect(peak).toBeGreaterThan(0.001);
    expect(peak).toBeLessThan(1);
  }
  expect(errors).toEqual([]);
});
