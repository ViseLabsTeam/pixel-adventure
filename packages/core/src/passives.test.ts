import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  attackPreview,
  createGame,
  passiveState,
  resolve,
  type Ability,
  type Action,
  type ClassId,
  type Content,
  type Dice,
  type Game,
} from "./index";

const content: Content = {
  ...prototype,
  map: {
    minX: 0,
    minY: 0,
    width: 9,
    height: 9,
    terrain: Array(9).fill("111111111"),
    spawns: [
      { x: 3, y: 4 },
      { x: 3, y: 5 },
    ],
    walls: [],
  },
  enemies: [
    {
      ...prototype.enemies[0],
      id: "foe",
      archetypeId: "goblin",
      x: 4,
      y: 4,
      hp: 500,
      maxHp: 500,
      defense: 5,
      resistance: 5,
      dodge: 5,
      agility: 5,
      range: 1,
      movement: 1,
    },
  ],
  zones: [],
  interactables: [],
  chests: [],
};

// D20 máximo y D6 sin bonificación para observar el orden de los modificadores.
const hit: Dice = (sides) => (sides === 20 ? 20 : 1);
const miss: Dice = (sides) => (sides === 100 ? 100 : 1);
function encounter(
  hero: ClassId,
  ally: ClassId = hero === "mage" ? "warrior" : "mage",
) {
  let game = createGame("passives", "ABC234", content);
  game = addPlayer(game, "hero", "Ada", hero, content);
  game = addPlayer(game, "ally", "Bea", ally, content);
  game = resolve(game, null, { type: "START" }, content, hit);
  for (const p of game.players) {
    p.resource = content.resource.max;
    p.hp = 100;
    Object.assign(p.stats, {
      maxHp: 100,
      damageMultiplier: 1,
      accuracy: 0,
      defense: 5,
      resistance: 5,
    });
  }
  return game;
}
function act(game: Game, action: Action, dice: Dice = hit) {
  return resolve(game, game.activePlayerId, action, content, dice);
}
function round(game: Game, dice: Dice = miss) {
  return act(act(game, { type: "END_TURN" }, dice), { type: "END_TURN" }, dice);
}
it("recupera el gasto anterior de la arquera antes de descartar los pasos", () => {
  const game = encounter("archer");
  delete game.movementSpent;
  game.movementRoll = 6;
  game.movementLeft = 3;
  expect(passiveState(game, game.players[0])).toMatchObject({ focused: false });
  const done = act(game, { type: "FINISH_MOVEMENT" });
  expect(passiveState(done, done.players[0])).toMatchObject({ focused: false });
  game.movementLeft = 4;
  const still = act(game, { type: "FINISH_MOVEMENT" });
  expect(passiveState(still, still.players[0])).toMatchObject({
    focused: true,
  });
});
function attack(game: Game, ability: Ability = "basic", dice: Dice = hit) {
  const pending = act(game, { type: "ATTACK", ability, targetId: "foe" }, dice);
  expect(pending.enemies).toEqual(game.enemies);
  return act(pending, { type: "ROLL_ATTACK_D6" }, dice);
}

describe("protección del paladín", () => {
  function guarded() {
    const game = encounter("mage", "paladin");
    game.players[1].resource = 0;
    return game;
  }
  it("reparte cada impacto tras defensa, redondea 4,5 a 5 y gana Fe una vez por ronda", () => {
    const game = guarded();
    expect(passiveState(game, game.players[1])).toMatchObject({
      kind: "paladin",
      allyIds: ["hero"],
      faithUsed: false,
    });
    game.enemies.push({ ...game.enemies[0], id: "second", x: 2 });
    const first = round(game, hit);
    expect(first.players.map((p) => p.hp)).toEqual([80, 90]);
    expect(first.players.map((p) => p.battleStats?.damageTaken)).toEqual([
      20, 10,
    ]);
    expect(first.players[1].resource).toBe(25);
    const second = round(structuredClone(first), hit);
    expect(second.players[1].resource).toBe(50);
    expect(game.players[1]).toMatchObject({ hp: 100, resource: 0 });
  });
  it("sin daño transferible no redondea hacia arriba ni otorga Fe", () => {
    const game = guarded();
    game.players[0].stats.defense = 19;
    const next = round(game, hit);
    expect(next.players.map((p) => p.hp)).toEqual([99, 100]);
    expect(next.players[1].resource).toBe(0);
  });
  it("una ronda guardada con Fe ya cobrada sigue protegiendo al aliado sin recargar otra vez", () => {
    const game = guarded();
    game.players[1].guardRound = game.round;
    expect(passiveState(game, game.players[1])).toMatchObject({
      faithUsed: true,
    });
    const after = round(structuredClone(game), hit);
    expect(after.players[1]).toMatchObject({ hp: 95, resource: 0 });
    expect(passiveState(after, after.players[1])).toMatchObject({
      faithUsed: false,
    });
  });
  it("limita la transferencia a la vida del paladín y conserva el daño restante", () => {
    const game = guarded();
    game.players[1].hp = 2;
    const next = round(game, hit);
    expect(next.players.map((p) => p.hp)).toEqual([87, 0]);
    expect(next.players.map((p) => p.battleStats?.damageTaken)).toEqual([
      13, 2,
    ]);
    expect(act(next, { type: "END_TURN" }).players[0].hp).toBe(72);
  });
  it("respeta el tope de Fe y excluye diagonales, golpes fallidos y daño periódico", () => {
    const game = guarded();
    game.players[1].resource = content.resource.max - 1;
    expect(round(game, hit).players[1].resource).toBe(content.resource.max);
    game.players[1].resource = 0;
    game.players[0].effects = [
      { kind: "poison", remaining: 2, sourceId: "foe" },
    ];
    const poisoned = round(game);
    expect(poisoned.players.map((p) => p.hp)).toEqual([98, 100]);
    expect(poisoned.players[1].resource).toBe(0);
    delete game.players[0].effects;
    game.players[1].x = 2;
    const distant = round(game, hit);
    expect(distant.players.map((p) => p.hp)).toEqual([85, 100]);
    expect(distant.players[1].resource).toBe(0);
  });
});

describe("daño físico y precisión", () => {
  it.each([
    [100, 15],
    [91, 15],
    [90, 16],
    [81, 16],
    [80, 17],
    [50, 20],
    [1, 24],
  ])("el guerrero con %i de 100 PV inflige %i tras defensa", (hp, amount) => {
    const game = encounter("warrior");
    game.players[0].hp = hp;
    expect(passiveState(game, game.players[0])).toMatchObject({
      kind: "warrior",
      damagePercent: (amount - 15) * 5,
    });
    expect(attack(game).enemies[0].hp).toBe(500 - amount);
  });
  it("la arquera conserva la bonificación si solo tira movimiento y la pierde incluso si regresa a su casilla", () => {
    const game = encounter("archer");
    const chance = (g: Game) =>
      attackPreview(g, g.players[0], g.enemies[0]).chance;
    const rolled = act(game, { type: "ROLL_MOVEMENT" });
    expect(passiveState(rolled, rolled.players[0])).toMatchObject({
      focused: true,
    });
    const otherTurn = act(rolled, { type: "END_TURN" });
    expect(passiveState(otherTurn, otherTurn.players[0])).toMatchObject({
      focused: false,
    });
    expect(chance(rolled)).toBe(85);
    const threshold: Dice = (sides) => (sides === 100 ? 85 : hit(sides));
    expect(attack(rolled, "basic", threshold).enemies[0].hp).toBe(481);
    const left = act(rolled, { type: "MOVE_STEP", direction: "LEFT" });
    const back = act(left, { type: "MOVE_STEP", direction: "RIGHT" });
    expect(passiveState(back, back.players[0])).toMatchObject({
      focused: false,
    });
    expect(chance(back)).toBe(70);
    expect(attack(back).enemies[0].hp).toBe(485);
    expect(
      act(
        back,
        { type: "ATTACK", targetId: "foe", ability: "basic" },
        threshold,
      ).pendingAttack,
    ).toBeNull();
    expect(chance(round(back))).toBe(85);
    game.players[0].stats.accuracy = 20;
    expect(chance(game)).toBe(95);
  });
});

describe("reacciones del mago", () => {
  it.each(["freeze", "frost"] as const)(
    "el fuego consume %s una sola vez y amplifica antes de resistencia",
    (kind) => {
      const game = encounter("mage");
      game.enemies[0].effects = [{ kind, remaining: 1, sourceId: "hero" }];
      const next = attack(game);
      expect(next.enemies[0].hp).toBe(475);
      expect(next.enemies[0].effects ?? []).toEqual([]);
      expect(attack(round(next)).enemies[0].hp).toBe(460);
    },
  );
  it("el choque térmico del especial consume la quemadura sin dejar congelación", () => {
    const game = encounter("mage");
    game.enemies[0].effects = [
      { kind: "burn", remaining: 2, sourceId: "ally" },
    ];
    const next = attack(game, "special");
    expect(next.enemies[0].hp).toBe(460);
    expect(next.enemies[0].effects ?? []).toEqual([]);
    expect(round(next).enemies[0].hp).toBe(460);
  });
  it("la escarcha permite moverse y conserva la reacción durante una sola fase", () => {
    const game = encounter("mage");
    game.enemies[0].x = 5;
    const thaw = round(attack(game, "special"));
    expect(thaw.enemies[0]).toMatchObject({
      x: 5,
      effects: [{ kind: "frost", remaining: 1 }],
    });
    const expired = round(thaw);
    expect(expired.enemies[0].x).toBe(4);
    expect(expired.enemies[0].effects ?? []).toEqual([]);
  });
  it.each(["freeze", "frost"] as const)(
    "la ulti consume %s e impide dos ataques",
    (kind) => {
      const game = encounter("mage");
      game.enemies[0].effects = [{ kind, remaining: 1, sourceId: "hero" }];
      const next = attack(game, "ultimate");
      expect(next.enemies[0].effects).toEqual([
        { kind: "stun", remaining: 2, sourceId: "hero" },
      ]);
      const after = round(round(next, hit), hit);
      expect(after.players[0].hp).toBe(100);
      expect(round(after, hit).players[0].hp).toBe(85);
    },
  );
  it("el fuego intensifica la quemadura sin superponer dos daños periódicos", () => {
    const game = encounter("mage");
    game.enemies[0].effects = [
      { kind: "burn", remaining: 1, sourceId: "ally" },
    ];
    const next = attack(game);
    expect(next.enemies[0].effects).toEqual([
      { kind: "blaze", remaining: 2, sourceId: "hero" },
    ]);
    const after = round(round(next));
    expect(after.enemies[0].hp).toBe(next.enemies[0].hp - 12);
    expect(after.enemies[0].effects ?? []).toEqual([]);
    expect(after.players[0].battleStats?.damageDealt).toBe(27);
    const refreshed = attack(round(next));
    expect(refreshed.enemies[0].effects).toEqual([
      { kind: "blaze", remaining: 2, sourceId: "hero" },
    ]);
    expect(round(refreshed).enemies[0].hp).toBe(refreshed.enemies[0].hp - 6);
  });
  it("el fuego sobre serpiente alcanza vecinos vivos y diagonales sin dañar aliados ni duplicar bajas", () => {
    const game = encounter("mage");
    const snake = game.enemies[0];
    snake.archetypeId = "snake";
    game.enemies.push(
      { ...snake, id: "adjacent", x: 5, hp: 10 },
      { ...snake, id: "diagonal", x: 5, y: 5, hp: 2 },
      { ...snake, id: "distant", x: 6, hp: 10 },
      { ...snake, id: "dead", y: 3, hp: 0 },
    );
    const preview = passiveState(game, game.players[0]);
    expect(preview).toMatchObject({
      kind: "mage",
      reactions: expect.arrayContaining([
        { targetId: "foe", ability: "basic", name: "Explosión tóxica" },
      ]),
    });
    if (preview.kind === "mage")
      expect(preview.reactions.some((r) => r.targetId === "dead")).toBe(false);
    const next = attack(game);
    expect(next.enemies.map((e) => e.hp)).toEqual([485, 6, 0, 10, 0]);
    expect(next.players.map((p) => p.hp)).toEqual([100, 100]);
    expect(next.players[0].battleStats).toMatchObject({
      damageDealt: 21,
      kills: 1,
    });
    expect(() => act(next, { type: "ROLL_ATTACK_D6" })).toThrow();
  });
  it("en una serpiente congelada el choque térmico tiene prioridad sobre el veneno natural", () => {
    const game = encounter("mage");
    const snake = game.enemies[0];
    snake.archetypeId = "snake";
    game.enemies.push({ ...snake, id: "nearby", x: 5 });
    snake.effects = [{ kind: "freeze", remaining: 1, sourceId: "hero" }];
    const next = attack(game);
    expect(next.enemies.map((e) => e.hp)).toEqual([475, 500]);
    expect(
      next.events.filter((e) => e.kind === "REACTION").map((e) => e.text),
    ).toEqual(["Choque térmico"]);
  });
  it("fallar o no superar la resistencia conserva estados y evita la explosión", () => {
    const game = encounter("mage");
    const snake = game.enemies[0];
    snake.archetypeId = "snake";
    game.enemies.push({ ...snake, id: "nearby", x: 5 });
    snake.effects = [{ kind: "freeze", remaining: 1, sourceId: "hero" }];
    expect(
      act(game, { type: "ATTACK", ability: "basic", targetId: "foe" }, miss)
        .enemies,
    ).toEqual(game.enemies);
    snake.resistance = 100;
    expect(attack(game).enemies).toEqual(game.enemies);
    delete snake.effects;
    expect(attack(game).enemies).toEqual(game.enemies);
  });
});
