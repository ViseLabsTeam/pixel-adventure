import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";

// Complementa la partida real de enemy-impact. Repetimos las tres respuestas
// posibles de la mesa con reloj virtual para que una tirada de cero no deje
// sin comprobar el retraso del daño ni una tirada alta oculte una esquiva.
test("la mesa distingue impacto, bloqueo y esquiva sobre la víctima indicada", async ({
  page,
}) => {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: resolve("apps/web"),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {Table} from "./src/features/table";
        const root=createRoot(document.querySelector("main"));
        const hero=(id,name,classId,slot,hp)=>({id,name,classId,slot,hp,stats:{maxHp:60},resource:100});
        const game={id:"fixture",round:1,status:"ACTIVE",stage:1,dungeon:{room:1},turnDeadlineAt:null,
          turnRemainingMs:45000,serverNow:0,onlinePlayerIds:["a","b"],activePlayerId:"a",
          enemies:[{id:"archer",name:"Arquero",hp:20}],events:[],players:[hero("a","Ada","paladin",0,60),hero("b","Bruno","warrior",1,48)]};
        const render=(view,key)=>root.render(<Table key={key} connection={{game:view}} session={{role:"DISPLAY"}}
          preferences={{tableSound:false,volume:0,reducedMotion:false}} />);
        window.start=key=>render({...game,revision:1},key);
        window.strike=({key,amount,dodge})=>render({...game,revision:2,animationPending:true,animationUntil:3000,
          players:[{...game.players[0],hp:60-amount},game.players[1]],
          events:[{id:"fixture:2:0",actorId:"archer",targetId:"a",amount,
            ...(dodge?{kind:"MISS",outcome:"dodge",text:"Ada esquiva el ataque de Arquero."}:
              {kind:"ENEMY",dice:[10,3],text:"Arquero inflige "+amount+" a Ada."})}]},key);
      `,
    },
    plugins: [
      {
        name: "sin-canvas",
        setup(bundle) {
          bundle.onResolve({ filter: /\/board\/game-board$/ }, () => ({
            path: "board",
            namespace: "fixture",
          }));
          bundle.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: "export default function Board(){return null}",
          }));
        },
      },
    ],
    define: {
      "process.env.NODE_ENV": '"production"',
      "import.meta.env": "{}",
      "import.meta.url": "location.href",
    },
    loader: { ".css": "empty" },
    jsx: "automatic",
    bundle: true,
    write: false,
    minify: true,
  });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:10Z"));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/impact-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<main></main>" }),
  );
  await page.goto("/impact-test");
  await page.addScriptTag({ content: outputFiles[0].text });
  expect(errors).toEqual([]);
  const life = (id: string) =>
    page.locator('[data-player-id="' + id + '"] .health-track');
  for (const [key, amount, dodge] of [
    ["impacto", 7, false],
    ["bloqueo", 0, false],
    ["esquiva", 0, true],
  ] as const) {
    await page.evaluate(
      (key) =>
        (window as typeof window & { start: (k: string) => void }).start(key),
      key,
    );
    await expect(life("a")).toHaveAttribute("aria-valuenow", "60");
    await expect(page.getByTestId("table-dice")).toHaveCount(0);
    await page.evaluate(
      (input) =>
        (
          window as typeof window & { strike: (data: typeof input) => void }
        ).strike(input),
      { key, amount, dodge },
    );
    const roll = page.getByTestId("table-dice");
    await expect(roll).toContainText("Arquero lanza los dados");
    await expect(page.locator(".event-log")).toHaveCount(0);
    await expect(life("a")).toHaveAttribute("aria-valuenow", "60");
    await page.clock.runFor(1620);
    await expect(roll).toContainText(
      dodge
        ? "¡Ataque esquivado!"
        : "d20: 10 · d6: 3 · " + amount + " de daño final",
    );
    await expect(page.locator(".event-log")).toContainText(
      dodge ? "Ada esquiva" : "Arquero inflige " + amount + " a Ada",
    );
    await page.clock.runFor(500);
    await expect(life("a")).toHaveAttribute("aria-valuenow", "60");
    await page.clock.runFor(200);
    await expect(life("a")).toHaveAttribute(
      "aria-valuenow",
      String(60 - amount),
    );
    await expect(life("b")).toHaveAttribute("aria-valuenow", "48");
  }
  expect(errors).toEqual([]);
});
