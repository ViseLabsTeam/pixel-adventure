import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  resolve,
  type Ability,
  type ClassId,
  type Content,
  type Dice,
  type Game,
} from "./index";

// Pasillo despejado, daño base 11 y D6 sin multiplicador.
const content: Content = {
  ...prototype,
  map: {
    minX: 0,
    minY: 0,
    width: 10,
    height: 8,
    terrain: Array(8).fill("1111111111"),
    walls: [],
    spawns: [
      { x: 2, y: 3 },
      { x: 3, y: 4 },
    ],
  },
  enemies: [
    {
      ...prototype.enemies[0],
      id: "enemy",
      archetypeId: "goblin",
      x: 3,
      y: 3,
      hp: 500,
      maxHp: 500,
      range: 1,
      movement: 1,
      defense: 0,
      resistance: 0,
    },
  ],
  chests: [],
  interactables: [],
  zones: [],
};
const hit: Dice = (sides) => (sides === 20 ? 11 : 1);
const miss: Dice = (sides) => (sides === 100 ? 100 : 1);

function encounter(
  hero: ClassId = "warrior",
  ally: ClassId = hero === "warrior" ? "archer" : "warrior",
) {
  let game = createGame("states", "ABC234", content);
  game = addPlayer(game, "one", "Ada", hero, content);
  game = addPlayer(game, "two", "Bea", ally, content);
  game = resolve(game, null, { type: "START" }, content, hit);
  for (const player of game.players) {
    player.resource = content.resource.max;
    player.hp = 100;
    Object.assign(player.stats, {
      maxHp: 100,
      damageMultiplier: 1,
      defense: 0,
      resistance: 7,
    });
  }
  return game;
}

function end(game: Game, dice = hit) {
  return resolve(
    game,
    game.activePlayerId,
    { type: "END_TURN" },
    content,
    dice,
  );
}
function round(game: Game, dice = hit) {
  return end(end(game, dice), dice);
}
function attack(game: Game, ability: Ability) {
  const pending = resolve(
    game,
    game.activePlayerId,
    { type: "ATTACK", targetId: "enemy", ability },
    content,
    hit,
  );
  expect(pending.enemies[0]).toEqual(game.enemies[0]);
  return resolve(
    pending,
    pending.activePlayerId,
    { type: "ROLL_ATTACK_D6" },
    content,
    hit,
  );
}

describe("estados aplicados al confirmar daño directo", () => {
  for (const [hero, ability, kind, remaining] of [
    ["warrior", "special", "sunder", 2],
    ["warrior", "ultimate", "burn", 2],
    ["mage", "special", "freeze", 1],
    ["mage", "ultimate", "stun", 1],
    ["archer", "special", "mark", 2],
    ["archer", "ultimate", "bleed", 2],
    ["paladin", "basic", "taunt", 1],
  ] as const) {
    it(`${kind} se aplica al resolver el D6 y vence tras ${remaining} fase(s) enemiga(s)`, () => {
      const game = encounter(hero);
      const snapshot = structuredClone(game);
      const applied = attack(game, ability);
      expect(game).toEqual(snapshot);
      const effect = { kind, remaining, sourceId: "one" };
      expect(applied.enemies[0].effects).toEqual([effect]);
      const after = round(applied, miss);
      expect(applied.enemies[0].effects).toEqual([effect]);
      if (remaining === 2)
        expect(after.enemies[0].effects).toEqual([{ ...effect, remaining: 1 }]);
      const expired = remaining === 2 ? round(after, miss) : after;
      expect(expired.enemies[0].effects ?? []).toEqual(
        kind === "freeze"
          ? [{ kind: "frost", remaining: 1, sourceId: "one" }]
          : [],
      );
    });
    it(`${kind} no aparece en un fallo ni cuando se absorbe todo el daño`, () => {
      const game = encounter(hero);
      const failed = resolve(
        game,
        "one",
        { type: "ATTACK", targetId: "enemy", ability },
        content,
        miss,
      );
      expect(failed.pendingAttack).toBeNull();
      expect(failed.enemies).toEqual(game.enemies);
      Object.assign(game.enemies[0], { defense: 100, resistance: 100 });
      expect(attack(game, ability).enemies).toEqual(game.enemies);
    });
  }
});

describe("efectos en combate", () => {
  it("al combinar marca y quemadura solo amplifica el golpe directo y conserva la autoría del daño", () => {
    const marked = attack(encounter("archer"), "special");
    const burning = attack(end(marked), "ultimate");
    expect(marked.enemies[0].hp - burning.enemies[0].hp).toBe(34); // ceil(floor(11 × 2,5) × 1,25)
    const saved = structuredClone(burning);
    const after = end(burning, miss);
    expect(burning).toEqual(saved);
    expect(after.enemies[0].hp).toBe(burning.enemies[0].hp - 3);
    expect(after.players[0].battleStats).toEqual(marked.players[0].battleStats);
    expect(after.players[1].battleStats?.damageDealt).toBe(37);
    expect(after.enemies[0].effects).toHaveLength(2);
    expect(after.events).toContainEqual(
      expect.objectContaining({
        kind: "STATUS_DAMAGE",
        targetId: "enemy",
        amount: 3,
      }),
    );
  });

  it("congelar a un enemigo que sangra evita el daño por movimiento sin alargar el sangrado", () => {
    const game = encounter("archer", "mage");
    game.enemies[0].x = 4;
    const bleeding = attack(game, "ultimate");
    const frozen = attack(end(bleeding), "special");
    const stopped = end(frozen);
    expect(stopped.enemies[0]).toMatchObject({
      x: 4,
      hp: frozen.enemies[0].hp,
    });
    expect(stopped.enemies[0].effects).toHaveLength(2);
    expect(stopped.enemies[0].effects).toEqual(
      expect.arrayContaining([
        { kind: "bleed", remaining: 1, sourceId: "one" },
        { kind: "frost", remaining: 1, sourceId: "two" },
      ]),
    );
    const moved = round(stopped);
    expect(moved.enemies[0]).toMatchObject({
      x: 3,
      hp: stopped.enemies[0].hp - 2,
    });
    expect(moved.enemies[0].effects ?? []).toEqual([]);
  });

  it("la rotura de armadura no reduce la resistencia a magia", () => {
    const game = encounter("warrior", "mage");
    Object.assign(game.enemies[0], { defense: 3, resistance: 5 });
    const weakened = end(attack(game, "special"));
    expect(attack(weakened, "basic").enemies[0].hp).toBe(
      weakened.enemies[0].hp - 6,
    );
  });

  it.each([
    [1, 13],
    [4, 11],
    [6, 10],
    [10, 7],
  ])(
    "la arquera sin pasos inflige 13 antes de restar la defensa %i reducida un 40 % redondeado hacia arriba",
    (defense, expected) => {
      const game = encounter();
      game.enemies[0].defense = defense;
      const weakened = end(attack(game, "special"));
      const after = attack(weakened, "basic");
      expect(weakened.enemies[0].hp - after.enemies[0].hp).toBe(expected);
      expect(after.enemies[0].defense).toBe(defense);
    },
  );

  it("la marca amplifica el daño final, redondea hacia arriba y se renueva sin apilar", () => {
    const game = encounter("archer");
    game.enemies[0].defense = 2;
    const marked = end(attack(game, "special"));
    const after = attack(marked, "basic");
    expect(marked.enemies[0].hp - after.enemies[0].hp).toBe(12); // ceil((11 - 2) × 1,25)
    const refreshed = attack(end(after, miss), "special");
    expect(refreshed.enemies[0].effects).toEqual([
      { kind: "mark", remaining: 2, sourceId: "one" },
    ]);
  });

  it("la quemadura se cobra antes de actuar y acredita solo los puntos de vida restantes y una baja", () => {
    const burning = attack(encounter(), "ultimate");
    const enemy = burning.enemies[0];
    enemy.hp = 5;
    const first = round(burning);
    expect(first.enemies[0].hp).toBe(2);
    expect(first.players[0].hp).toBe(89);
    const next = round(first);
    expect(next.enemies[0].hp).toBe(0);
    expect(next.players[0].hp).toBe(89);
    expect(next.players[0].battleStats).toMatchObject({
      damageDealt: burning.players[0].battleStats!.damageDealt + 5,
      kills: 1,
    });
    expect(round(next).players[0].battleStats).toEqual(
      next.players[0].battleStats,
    );
  });

  it("congelado no avanza pero puede golpear si ya está a alcance", () => {
    const frozen = attack(encounter("mage"), "special");
    expect(round(frozen).players[0].hp).toBe(89);
    frozen.enemies[0].x = 4;
    const held = round(frozen);
    expect(held.enemies[0].x).toBe(4);
    expect(held.players[0].hp).toBe(100);
    expect(round(held).enemies[0].x).toBe(3);
  });

  it("aturdido avanza pero no golpea hasta la fase siguiente", () => {
    const game = encounter("mage");
    game.enemies[0].x = 4;
    const moved = round(attack(game, "ultimate"));
    expect(moved.enemies[0]).toMatchObject({ x: 3, y: 3 });
    expect(moved.players[0].hp).toBe(100);
    expect(round(moved).players[0].hp).toBe(89);
  });

  it("el sangrado cuenta pasos reales y corta el movimiento al morir", () => {
    const game = encounter("archer");
    game.enemies[0].movement = 3;
    const bleeding = attack(game, "ultimate");
    const enemy = bleeding.enemies[0];
    expect(round(bleeding).enemies[0].hp).toBe(enemy.hp);
    enemy.x = 5;
    const moved = round(bleeding);
    expect(moved.enemies[0]).toMatchObject({ x: 3, y: 3, hp: enemy.hp - 4 });
    enemy.hp = 1;
    const dead = round(bleeding);
    expect(dead.enemies[0]).toMatchObject({ x: 4, y: 3, hp: 0 });
    expect(dead.players[0].battleStats).toMatchObject({
      damageDealt: bleeding.players[0].battleStats!.damageDealt + 1,
      kills: 1,
    });
    expect(dead.players.map((p) => p.hp)).toEqual([100, 100]);
  });

  it("la provocación antepone al paladín al primer jugador alcanzable solo una fase", () => {
    const game = end(encounter("mage", "paladin"));
    const provoked = end(attack(game, "basic"));
    expect(provoked.players.map((p) => p.hp)).toEqual([100, 89]);
    expect(round(provoked).players.map((p) => p.hp)).toEqual([89, 89]);
  });

  it("el Eco usa resistencia mágica en vez de armadura", () => {
    const game = encounter();
    game.enemies[0].archetypeId = "wisp";
    expect(round(game).players[0].hp).toBe(96);
  });
});

describe("veneno de serpiente", () => {
  it("una mordida totalmente absorbida no envenena", () => {
    const game = encounter();
    game.enemies[0].archetypeId = "snake";
    game.players[0].stats.defense = 11;
    const next = round(game);
    expect(next.players[0].hp).toBe(100);
    expect(next.players[0].effects ?? []).toEqual([]);
  });

  it("al final de los dos turnos propios quita 2 y 4 y una nueva mordida no reinicia el contador", () => {
    const game = encounter();
    game.enemies[0].archetypeId = "snake";
    const bitten = round(game);
    expect(bitten.players[0].hp).toBe(89);
    expect(bitten.players[0].effects).toEqual([
      { kind: "poison", remaining: 2, sourceId: "enemy" },
    ]);
    const tick = end(bitten);
    expect(tick.players[0].hp).toBe(87);
    const again = end(tick);
    expect(again.players[0].hp).toBe(76);
    expect(again.players[0].effects).toEqual([
      { kind: "poison", remaining: 1, sourceId: "enemy" },
    ]);
    const expired = end(again);
    expect(expired.players[0].hp).toBe(72);
    expect(expired.players[0].battleStats?.damageTaken).toBe(28);
    expect(expired.players[0].effects ?? []).toEqual([]);
    expect(bitten.players[0].hp).toBe(89);
  });

  it("el fallo no envenena y el daño letal de veneno se limita a la vida disponible", () => {
    const game = encounter();
    game.enemies[0].archetypeId = "snake";
    expect(round(game, miss).players[0].effects ?? []).toEqual([]);
    game.players[0].hp = 12;
    const lost = end(round(game));
    expect(lost.players[0].hp).toBe(0);
    expect(lost.players[0].battleStats?.damageTaken).toBe(12);
    expect(lost.activePlayerId).toBe("two");
  });
});
