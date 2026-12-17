import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  resolve,
  type Content,
  type Game,
} from "./index";

const arena: Content = {
  ...prototype,
  map: {
    minX: 0,
    minY: 0,
    width: 5,
    height: 3,
    terrain: ["11111", "11111", "11111"],
    walls: [],
    spawns: [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
  },
  enemies: [],
  chests: [],
  zones: [{ id: "exit", kind: "exit", name: "Salida", x: 2, y: 2 }],
  interactables: [1, 2].map((x) => ({
    id: `pillar-${x}`,
    kind: "pillar",
    name: "Pilar",
    itemDefinition: "",
    used: false,
    x,
    y: 0,
  })),
};

function start() {
  let game = createGame("pillars", "ABC234", arena);
  game = addPlayer(game, "one", "Ada", "paladin", arena);
  game = addPlayer(game, "two", "Bea", "mage", arena);
  return resolve(game, null, { type: "START" }, arena, () => 1);
}

function interact(game: Game, targetId: string) {
  return resolve(
    game,
    game.activePlayerId,
    { type: "INTERACT", targetId },
    arena,
    () => 1,
  );
}

function secondTurn() {
  const first = interact(start(), "pillar-1");
  return resolve(first, "one", { type: "END_TURN" }, arena, () => 1);
}

describe("pilares del umbral", () => {
  it("comparte el progreso y solo invoca al activar el último pilar", () => {
    const game = start();
    expect(() => interact(game, "pillar-2")).toThrow(
      expect.objectContaining({ code: "OUT_OF_RANGE" }),
    );
    const first = interact(game, "pillar-1");
    expect(first.actionUsed).toBe(true);
    expect(first.enemies).toHaveLength(0);
    expect(first.events.slice(-2)).toMatchObject([
      { kind: "PILLAR", actorId: "one", targetId: "pillar-1" },
      { kind: "XP_GAINED", amount: 25 },
    ]);
    const next = resolve(first, "one", { type: "END_TURN" }, arena, () => 1);
    const summoned = interact(next, "pillar-2");
    expect(summoned.actionUsed).toBe(true);
    expect(summoned.players.map((p) => p.progress?.xp)).toEqual([50, 50]);
    expect(summoned.interactables.every((object) => object.used)).toBe(true);
    expect(summoned.enemies).toHaveLength(1);
    expect(summoned.enemies[0]).toMatchObject({
      id: "final-boss",
      archetypeId: "final-boss",
      x: 3,
      y: 1,
    });
    expect(summoned.enemies[0].hp).toBeGreaterThan(0);
    expect(summoned.encounterMode).toBe("COMBAT");
    expect(
      summoned.events.filter((event) => event.kind === "BOSS_SUMMONED"),
    ).toHaveLength(1);
    const recovered = structuredClone(summoned);
    recovered.actionUsed = false;
    recovered.enemies[0].hp = 0;
    expect(() => interact(recovered, "pillar-2")).toThrow(
      expect.objectContaining({ code: "ALREADY_USED" }),
    );
    expect(recovered.enemies).toHaveLength(1);
  });

  it("sin espacio libre conserva la acción y el último pilar", () => {
    const game = secondTurn();
    game.map.walls.push({ x: 2, y: 0 }, { x: 3, y: 1 }, { x: 2, y: 2 });
    expect(() => interact(game, "pillar-2")).toThrow(
      expect.objectContaining({ code: "NO_SPAWN_SPACE" }),
    );
    expect(game.interactables[1].used).toBe(false);
    expect(game.actionUsed).toBe(false);
    expect(game.enemies).toHaveLength(0);
  });

  it("exige la invocación, la derrota del jefe y la limpieza del patio para salir", () => {
    const next = secondTurn();
    expect(() => interact(next, "exit")).toThrow(
      expect.objectContaining({ code: "PILLARS_INACTIVE" }),
    );
    const game = interact(next, "pillar-2");
    game.actionUsed = false;
    expect(() => interact(game, "exit")).toThrow(
      expect.objectContaining({ code: "BOSS_UNDEFEATED" }),
    );
    game.enemies[0].hp = 1;
    game.enemies.push({ ...prototype.enemies[0], x: 4, y: 2 });
    const attack = resolve(
      game,
      "two",
      { type: "ATTACK", targetId: "final-boss" },
      arena,
      (sides) => (sides === 100 ? 1 : 20),
    );
    const defeated = resolve(
      attack,
      "two",
      { type: "ROLL_ATTACK_D6" },
      arena,
      () => 6,
    );
    expect(defeated.enemies[0].hp).toBe(0);
    expect(defeated.players[1].battleStats?.kills).toBe(1);
    expect(defeated.status).toBe("ACTIVE");
    defeated.actionUsed = false;
    expect(() => interact(defeated, "exit")).toThrow(
      expect.objectContaining({ code: "ENEMIES_REMAIN" }),
    );
    defeated.enemies[1].hp = 0;
    expect(interact(defeated, "exit").status).toBe("WON");
  });

  it("conserva la salida en campañas anteriores sin pilares", () => {
    const game = start();
    game.interactables = [];
    game.players[0].y = 2;
    expect(interact(game, "exit").status).toBe("WON");
  });
});
