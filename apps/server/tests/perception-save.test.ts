import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import {
  animationTimings,
  combatPresentation,
  diceTimings,
} from "@umbral/content";
import { prototype, spawnEnemy } from "@umbral/content/prototype";
import {
  createGame,
  addPlayer,
  enablePerception,
  resolve,
  type Game,
} from "@umbral/core";
import { commandSchema, gameViewSchema, receiptSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { animationDuration } from "../src/application/animation-duration";
import { validateSave } from "../src/persistence/database";

function fixture(modern = true) {
  let game = createGame(randomUUID(), "ABC234", prototype);
  game = addPlayer(game, randomUUID(), "Ada", "warrior", prototype);
  game = addPlayer(game, randomUUID(), "Bea", "mage", prototype);
  const hero = game.players[0];
  game.players[1].x = hero.x - 2;
  game.enemies = [
    {
      ...spawnEnemy("goblin", hero.x + 1, hero.y),
      defense: 0,
      hp: 100,
      maxHp: 100,
    },
  ];
  game.map.walls = [];
  if (modern) {
    enablePerception(game);
    game.enemies[0].awareness = { facing: "E" };
  }
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}
function view(game: Game, display = false) {
  const playerId = display ? null : game.players[0].id;
  return projectView(
    game,
    {
      campaignId: game.id,
      role: display ? "DISPLAY" : "PLAYER",
      playerId,
      tokenHash: "test",
    },
    [],
    null,
  );
}
const attack = {
  type: "ATTACK",
  targetId: "goblin",
  ability: "basic",
} as const;
function surprise(game: Game) {
  return resolve(game, game.activePlayerId, attack, prototype, (sides) =>
    sides === 20 ? 10 : 1,
  );
}
const restore = (game: Game) => validateSave(JSON.parse(JSON.stringify(game)));

describe("percepción guardada y proyectada", () => {
  it("un guardado clásico conserva el D6 y no deriva visión nueva al cargar", () => {
    const game = restore(fixture(false));
    expect(game.perceptionVersion).toBeUndefined();
    expect(view(game).enemies[0].vision).toBeUndefined();
    expect(view(game).stealth).toBeFalsy();
    expect(surprise(game).pendingAttack).toMatchObject({
      targetId: "goblin",
      d20: 10,
    });
  });
  it("restaura memoria y orientación y proyecta solo estado y celdas, sin posición recordada", () => {
    const game = fixture();
    const enemy = game.enemies[0];
    enemy.awareness!.memory = { x: enemy.x + 2, y: enemy.y + 1, remaining: 1 };
    const next = restore(game);
    expect(next.enemies[0].awareness).toEqual(enemy.awareness);
    for (const display of [true, false]) {
      const projected = view(next, display);
      expect(projected.stealth).toBe(false);
      expect(projected.enemies[0]).not.toHaveProperty("awareness");
      expect(projected.enemies[0]).not.toHaveProperty("memory");
      const vision = projected.enemies[0].vision!;
      expect(Object.keys(vision).sort()).toEqual(["cells", "facing", "state"]);
      expect(vision).toMatchObject({ state: "searching", facing: "E" });
      expect(vision.cells).toContainEqual({ x: enemy.x + 1, y: enemy.y });
      expect(vision.cells).not.toContainEqual({ x: enemy.x - 1, y: enemy.y });
      expect(gameViewSchema.parse(projected).enemies[0].vision).toEqual(vision);
    }
    next.enemies[0].hp = 0;
    expect(view(next).enemies[0].vision).toBeUndefined();
  });
  it.each([
    undefined,
    { facing: "NE" },
    { facing: "E", memory: { x: 5, y: 0, remaining: 0 } },
    { facing: "E", memory: { x: 5, y: 0, remaining: 3 } },
    { facing: "E", memory: { x: 0.5, y: 0, remaining: 2 } },
    { facing: "E", memory: { x: 40, y: 0, remaining: 2 } },
    { facing: "E", memory: { x: 5, y: 0, remaining: 2, targetId: "hidden" } },
  ])("rechaza estado de percepción incompatible %j", (awareness) => {
    const game = fixture();
    Object.assign(game.enemies[0], { awareness });
    expect(() => restore(game)).toThrow();
  });
  it("rechaza orientación sin versión y versión desconocida", () => {
    const game = fixture();
    for (const perceptionVersion of [undefined, 2])
      expect(() => validateSave({ ...game, perceptionVersion })).toThrow();
  });
  it("la misma revisión persiste D20 e impacto y reserva tiempo para uno solo de cada uno", () => {
    const before = fixture();
    expect(view(before).stealth).toBe(true);
    const after = restore(surprise(before));
    const projected = gameViewSchema.parse(view(after));
    expect(projected.stealth).toBe(false);
    const events = projected.events.filter((e) => e.kind.startsWith("ATTACK"));
    expect(events).toMatchObject([
      { kind: "ATTACK_D20", dice: [10], surprise: true, outcome: "critical" },
      {
        kind: "ATTACK",
        dice: [10],
        surprise: true,
        outcome: "critical",
        amount: 15,
      },
    ]);
    const receipt = receiptSchema.parse({
      commandId: randomUUID(),
      revision: after.revision,
      events,
    });
    expect(receipt.events).toEqual(events);
    expect(
      animationDuration(before, after, attack, before.activePlayerId),
    ).toBe(
      diceTimings.d20 +
        combatPresentation.rollResultMs +
        animationTimings.warrior.basic +
        combatPresentation.totalMs,
    );
    const failed = resolve(
      before,
      before.activePlayerId,
      attack,
      prototype,
      (s) => s,
    );
    expect(
      animationDuration(before, failed, attack, before.activePlayerId),
    ).toBe(diceTimings.d20 + combatPresentation.rollResultMs);
  });
  it("rechaza una sorpresa con D6, dado imposible o crítico inexistente", () => {
    const game = surprise(fixture());
    const hit = game.events.find((e) => e.kind === "ATTACK")!;
    for (const extra of [
      { kind: "ATTACK_D6" },
      { dice: [10, 6] },
      { dice: [21] },
      { outcome: undefined },
      { amount: 0 },
    ]) {
      const events = [{ ...hit, ...extra }];
      expect(() => validateSave({ ...game, events })).toThrow();
      expect(
        receiptSchema.safeParse({
          commandId: randomUUID(),
          revision: game.revision,
          events,
        }).success,
      ).toBe(false);
    }
  });
  it("el cliente no puede decidir sigilo, percepción ni resultado del ataque", () => {
    const command = {
      commandId: randomUUID(),
      expectedRevision: 1,
      action: attack,
    };
    expect(commandSchema.safeParse(command).success).toBe(true);
    for (const override of [
      { surprise: true },
      { stealth: true },
      { awareness: { facing: "S" } },
      { outcome: "critical" },
      { perceptionVersion: 1 },
    ]) {
      expect(commandSchema.safeParse({ ...command, ...override }).success).toBe(
        false,
      );
      expect(
        commandSchema.safeParse({
          ...command,
          action: { ...attack, ...override },
        }).success,
      ).toBe(false);
    }
  });
});
