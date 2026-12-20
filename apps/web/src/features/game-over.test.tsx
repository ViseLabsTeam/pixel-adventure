import { renderToStaticMarkup } from "react-dom/server";
import type { GameView } from "@umbral/protocol";
import { it, expect } from "vitest";
import { GameOver } from "./game-over";

function result(status: "WON" | "LOST", old = false, partner = false) {
  const game = {
    status,
    stage: 1,
    dungeon: { room: 1 },
    round: 3,
    players: [
      {
        id: "one",
        name: "Sol",
        slot: 0,
        classId: "mage",
        hp: 0,
        stats: { maxHp: 24 },
        equipment: {},
        battleStats: old
          ? undefined
          : {
              damageDealt: 31,
              damageTaken: 24,
              kills: 2,
              revives: 1,
              counters: 2,
              wallsBroken: 0,
            },
      },
    ],
  } as unknown as GameView;
  if (partner)
    game.players.push({
      ...game.players[0],
      id: "two",
      name: "Luna",
      slot: 5,
      battleStats: { damageDealt: 12, damageTaken: 0, kills: 0 },
    });
  return renderToStaticMarkup(<GameOver game={game} onHome={() => {}} />);
}
it.each(["WON", "LOST"] as const)(
  "muestra medallas desplegables con sus metas en %s",
  (status) => {
    const html = result(status);
    expect(html).toContain('data-celebrate="' + (status === "WON") + '"');
    expect(html).toContain("Medallas personales");
    expect(html).toContain("Luz del umbral");
    expect(html).toContain("Acero del desquite");
    expect(html).toContain("Rescates · 1 / 1");
    expect(html).toContain("Contraataques · 2 / 2");
    expect(html).not.toContain("Abrecaminos");
  },
);
it("oculta los premios en una expedición sin registro", () => {
  const html = result("LOST", true);
  expect(html).not.toContain("Medallas personales");
  expect(html).not.toContain("Figura de la expedición");
  expect(html).toContain("Sin registro de combate");
});
it("conserva el total accesible y representa cada aporte positivo con su color", () => {
  const html = result("WON", false, true);
  expect(html).toContain('class="result-final">43</span>');
  expect(html).toContain(
    'aria-hidden="true" class="result-roll" style="--result-tally:43"',
  );
  expect(html).toContain(
    'title="Sol · 31" style="flex-grow:31;background-color:#ffd272"',
  );
  expect(html).toContain(
    'title="Luna · 12" style="flex-grow:12;background-color:#bedb6d"',
  );
  expect(html).not.toContain('title="Luna · 0"');
  expect(html).toContain("Contraataques</dt><dd>—</dd>");
  expect(html).toContain("Volver al inicio");
});
it("omite el recuento si la victoria no tiene datos y conserva los controles", () => {
  const html = result("WON", true);
  expect(html).toContain('data-celebrate="false"');
  expect(html).not.toContain("result-roll");
  expect(html).not.toContain("result-share");
  expect(html).toContain("Volver al inicio");
});
