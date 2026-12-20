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

function encounter(first: "bard" | "necromancer" = "bard") {
  let g = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g = addPlayer(g, randomUUID(), "Ada", first, prototype);
  g = addPlayer(g, randomUUID(), "Bea", "paladin", prototype);
  g = resolve(g, null, { type: "START" }, prototype, () => 6, 1000);
  return g;
}
const reload = (g: Game) => validateSave(JSON.parse(JSON.stringify(g)));

it("recupera los vínculos activos y gastados sin permitir que un vivo o un jugador ajeno controle el espíritu", () => {
  const g = encounter("necromancer");
  const [owner, other] = g.players;
  const [, fallen, spent] = g.enemies;
  for (const corpse of [fallen, spent]) {
    corpse.hp = 0;
    corpse.bound = { sourceId: owner.id, rounds: corpse === spent ? 0 : 2 };
  }
  const saved = reload(g);
  for (const playerId of [null, owner.id, other.id]) {
    const v = gameViewSchema.parse(
      projectView(
        saved,
        {
          campaignId: g.id,
          playerId,
          role: playerId ? "PLAYER" : "DISPLAY",
          tokenHash: "test",
        },
        [],
        null,
      ),
    );
    expect(v.players[0].passive).toEqual({ kind: "necromancer", spirits: 1 });
    expect(v.enemies[1].bound).toEqual(fallen.bound);
    expect(v.enemies[2].bound).toEqual(spent.bound);
  }
  for (const link of [
    { sourceId: other.id, rounds: 1 },
    { sourceId: owner.id, rounds: 4 },
    { sourceId: owner.id, rounds: -1 },
  ]) {
    fallen.bound = link;
    expect(() => reload(g)).toThrow();
  }
  fallen.bound = { sourceId: owner.id, rounds: 2 };
  fallen.hp = 1;
  expect(() => reload(g)).toThrow();
});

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
