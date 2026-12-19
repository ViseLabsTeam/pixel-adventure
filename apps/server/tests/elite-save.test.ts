import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type Game,
} from "@umbral/core";
import { gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function encounter() {
  let g = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g = addPlayer(g, randomUUID(), "Ada", "bard", prototype);
  g = addPlayer(g, randomUUID(), "Bea", "paladin", prototype);
  g = resolve(g, null, { type: "START" }, prototype, () => 6, 1000);
  return g;
}
const reload = (g: Game) => validateSave(JSON.parse(JSON.stringify(g)));

it("recupera un élite, su reanimación gastada y un escudo parcial en mesa y controles", () => {
  const g = encounter();
  g.players[1].comboShield = 5;
  g.enemies[1].revived = true;
  g.enemies[1].hp = 1;
  const saved = reload(g);
  for (const playerId of [null, g.players[0].id]) {
    const view = gameViewSchema.parse(
      projectView(
        saved,
        {
          campaignId: saved.id,
          playerId,
          role: playerId ? "PLAYER" : "DISPLAY",
          tokenHash: "test",
        },
        [],
        null,
      ),
    );
    expect(view.enemies[0].elite).toBe("necromancer");
    expect(view.enemies[1].revived).toBe(true);
    expect(view.players[1].comboShield).toBe(5);
  }
});

it("admite archivos previos sin rasgo y rechaza élites y escudos incompatibles", () => {
  const g = encounter();
  delete g.enemies[0].elite;
  expect(reload(g).enemies[0].elite).toBeUndefined();
  g.enemies[0].revived = true;
  g.enemies[0].hp = 1;
  expect(() => reload(g)).toThrow();
  delete g.enemies[0].revived;
  g.enemies[0].elite = "berserker";
  g.enemies[1].elite = "vampiric";
  expect(() => reload(g)).toThrow();
  delete g.enemies[1].elite;
  g.players[0].comboShield = 9;
  expect(() => reload(g)).toThrow();
  g.players[0].comboShield = 5;
  g.players[0].hp = 0;
  expect(() => reload(g)).toThrow();
});
