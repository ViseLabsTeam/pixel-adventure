import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  resolve,
  rollDamage,
  effectiveStats,
  attackPreview,
  type ClassId,
  type Game,
  type Dice,
} from "./index";

function encounter(hero: ClassId = "warrior") {
  let game = createGame("duel", "ABC234", prototype);
  game = addPlayer(game, "one", "Ada", hero, prototype);
  game = addPlayer(
    game,
    "two",
    "Bea",
    hero === "mage" ? "warrior" : "mage",
    prototype,
  );
  const [player, ally] = game.players;
  ally.x = player.x - 5;
  game.map.walls = [];
  game.chests = [];
  game.enemies = [
    {
      ...prototype.enemies[0],
      id: "foe",
      archetypeId: "goblin",
      x: player.x + 1,
      y: player.y,
      hp: 100,
      maxHp: 100,
      range: 1,
      movement: 0,
      defense: 0,
      resistance: 0,
      accuracy: 4,
      dodge: 4,
      agility: 6,
    },
  ];
  Object.assign(player.stats, { accuracy: 4, dodge: 4, agility: 6 });
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}

function phase(game: Game, dice: Dice) {
  const ally = resolve(game, "one", { type: "END_TURN" }, prototype, dice);
  return resolve(ally, "two", { type: "END_TURN" }, prototype, dice);
}

function attack(game: Game, d100 = 1, d6 = 1, d20 = 20) {
  const aimed = resolve(
    game,
    "one",
    { type: "ATTACK", targetId: "foe", ability: "basic" },
    prototype,
    (sides) => (sides === 100 ? d100 : d20),
  );
  return aimed.pendingAttack
    ? resolve(aimed, "one", { type: "ROLL_ATTACK_D6" }, prototype, () => d6)
    : aimed;
}

describe("críticos", () => {
  it.each([
    [20, 1, 0, 20, undefined],
    [20, 5, 0, 30, undefined],
    [20, 6, 3, 27, "critical"],
    [10, 6, 15, 0, undefined],
  ] as const)(
    "D20 %i, D6 %i y defensa %i no multiplican dos veces",
    (d20, d6, defense, amount, outcome) => {
      const game = encounter();
      game.enemies[0].defense = defense;
      const result = attack(game, 1, d6, d20);
      for (const kind of ["ATTACK_D6", "ATTACK"]) {
        const event = result.events.find((e) => e.kind === kind)!;
        expect(event.amount).toBe(amount);
        expect(event.outcome).toBe(outcome);
      }
      expect(result.enemies[0].hp).toBe(100 - amount);
      expect(
        result.events.find((e) => e.kind === "ATTACK_D20")?.outcome,
      ).toBeUndefined();
    },
  );
  it("conserva el daño de sigilo sin tirar D6", () => {
    const rolls: number[] = [];
    const hit = rollDamage(
      (sides) => {
        rolls.push(sides);
        return 20;
      },
      3,
      true,
    );
    expect(hit.amount).toBe(27);
    expect(rolls).toEqual([20]);
  });
  it.each([5, 6])("el enemigo mantiene ×1,50 en D6 %i", (d6) => {
    const game = encounter();
    const defense = effectiveStats(game, game.players[0]).defense;
    const result = phase(game, (sides) =>
      sides === 100 ? 1 : sides === 20 ? 20 : d6,
    );
    const event = result.events.find((e) => e.kind === "ENEMY")!;
    expect(event.amount).toBe(30 - defense);
    expect(event.outcome).toBe(d6 === 6 ? "critical" : undefined);
  });
  it("no marca crítico si el enemigo no supera la defensa", () => {
    const result = phase(encounter(), (sides) => (sides === 6 ? 6 : 1));
    const event = result.events.find((e) => e.kind === "ENEMY")!;
    expect(event.amount).toBe(0);
    expect(event.outcome).toBeUndefined();
  });
  it("el D6 común solo marca a los blancos con daño positivo", () => {
    const game = encounter();
    game.players[0].resource = prototype.resource.max;
    const first = game.enemies[0];
    game.enemies.push({
      ...first,
      id: "blocked",
      x: first.x + 1,
      defense: 100,
    });
    const aimed = resolve(
      game,
      "one",
      { type: "ATTACK", targetId: first.id, ability: "ultimate" },
      prototype,
      (sides) => (sides === 100 ? 1 : 20),
    );
    const next = resolve(
      aimed,
      "one",
      { type: "ROLL_ATTACK_D6" },
      prototype,
      () => 6,
    );
    expect(next.events.find((e) => e.kind === "ATTACK_D6")?.outcome).toBe(
      "critical",
    );
    expect(
      next.events
        .filter((e) => e.kind === "ATTACK")
        .map((e) => [e.targetId, e.outcome]),
    ).toEqual([
      ["foe", "critical"],
      ["blocked", undefined],
    ]);
  });
});

describe("esquivas y contraataques", () => {
  it("la evasión 4,5 concede 14 puntos de esquiva, sin perder el último por precisión decimal", () => {
    const game = encounter();
    Object.assign(game.enemies[0], { dodge: 6, agility: 1 });
    expect(attackPreview(game, game.players[0], game.enemies[0]).chance).toBe(
      84,
    );
    const miss = (roll: number) =>
      attack(game, roll).events.find(
        (event) => event.kind === "ATTACK_MISS_ROLL",
      );
    expect(miss(98)).toMatchObject({ outcome: "dodge" });
    expect(miss(99)?.outcome).toBeUndefined();
  });
  it.each([
    [99, "dodge"],
    [100, undefined],
  ] as const)(
    "D100 %i reserva el 100 para un fallo puro aun con evasión alta",
    (roll, outcome) => {
      const game = encounter();
      for (const stats of [game.players[0].stats, game.enemies[0]]) {
        Object.assign(stats, { accuracy: 14, dodge: 10, agility: 10 });
      }
      const result = attack(game, roll);
      const enemy = phase(game, () => roll);
      for (const event of [
        result.events.find((e) => e.kind === "ATTACK_MISS_ROLL"),
        enemy.events.find((e) => e.kind === "MISS"),
      ]) {
        expect(event).toBeDefined();
        expect(event!.outcome).toBe(outcome);
      }
      expect(enemy.events.some((e) => e.kind === "COUNTER")).toBe(roll === 99);
    },
  );
  // Evasión 4,6. El acierto termina en 83 y la esquiva cubre 14 resultados.
  it.each([
    [83, "hit"],
    [84, "dodge"],
    [97, "dodge"],
    [98, "miss"],
  ] as const)(
    "D100 %i distingue el resultado de los dos bandos",
    (roll, result) => {
      const game = encounter();
      expect(attackPreview(game, game.players[0], game.enemies[0]).chance).toBe(
        83,
      );
      const hero = attack(game, roll);
      const enemy = phase(game, (sides) => (sides === 100 ? roll : 1));
      const success = result === "hit";
      for (const event of [
        hero.events.find(
          (e) => e.kind === (success ? "ATTACK" : "ATTACK_MISS_ROLL"),
        ),
        enemy.events.find((e) => e.kind === (success ? "ENEMY" : "MISS")),
      ]) {
        expect(event).toBeDefined();
        expect(event!.outcome).toBe(result === "dodge" ? "dodge" : undefined);
      }
      expect(hero.events.some((e) => e.kind === "COUNTER")).toBe(false);
      expect(enemy.events.some((e) => e.kind === "COUNTER")).toBe(
        result === "dodge",
      );
    },
  );
  it("responde solo una vez por fase y héroe, sin consumir recurso, acción ni tirar más dados", () => {
    const game = encounter();
    const [one, two] = game.players;
    Object.assign(two.stats, { dodge: 4, agility: 6 });
    const foe = game.enemies[0];
    game.enemies.push(
      { ...foe, id: "second", x: one.x, y: one.y + 1 },
      { ...foe, id: "third", x: two.x + 1 },
    );
    const snapshot = structuredClone(game);
    const rolls: number[] = [];
    const dice: Dice = (sides) => {
      rolls.push(sides);
      return 90;
    };
    const next = phase(game, dice);
    expect(game).toEqual(snapshot);
    expect(rolls).toEqual([100, 100, 100]);
    expect(
      next.events
        .filter((e) => e.kind === "COUNTER")
        .map((e) => [e.actorId, e.targetId]),
    ).toEqual([
      ["one", "foe"],
      ["two", "third"],
    ]);
    expect(next.players.map((p) => p.resource)).toEqual(
      game.players.map((p) => p.resource),
    );
    expect(next.actionUsed).toBe(false);
    const again = phase(next, dice);
    expect(again.events.filter((e) => e.kind === "COUNTER")).toHaveLength(4);
  });
  it("una esquiva fuera de alcance no gasta la respuesta contra un enemigo adyacente", () => {
    const game = encounter();
    const foe = game.enemies[0];
    game.enemies.push({ ...foe, id: "adjacent" });
    foe.x++;
    foe.range = 2;
    const next = phase(game, () => 85);
    const events = next.events.filter((e) =>
      ["MISS", "COUNTER"].includes(e.kind),
    );
    expect(events.map((e) => [e.kind, e.actorId, e.targetId])).toEqual([
      ["MISS", "foe", "one"],
      ["MISS", "adjacent", "one"],
      ["COUNTER", "one", "adjacent"],
    ]);
  });
  it("un muro corta la línea de tiro y evita la respuesta", () => {
    const game = encounter("mage");
    const foe = game.enemies[0];
    game.map.walls.push({ x: foe.x, y: foe.y });
    foe.x++;
    foe.range = 2;
    const next = phase(game, () => {
      throw new Error("no corresponde tirar");
    });
    expect(next.events.some((e) => e.kind === "COUNTER")).toBe(false);
  });
  it("aplica armadura reducida y marca sin activar la furia por heridas", () => {
    const game = encounter();
    game.players[0].hp = 10;
    game.enemies[0].defense = 7;
    game.enemies[0].effects = [
      { kind: "sunder", sourceId: "one", remaining: 2 },
      { kind: "mark", sourceId: "two", remaining: 2 },
    ];
    const next = phase(game, () => 90);
    const index = next.events.findIndex((e) => e.kind === "MISS");
    expect(next.events[index]).toMatchObject({ outcome: "dodge" });
    expect(next.events[index + 1]).toMatchObject({
      kind: "COUNTER",
      actorId: "one",
      targetId: "foe",
      ability: "basic",
      amount: 5,
    });
    expect(next.enemies[0].hp).toBe(95);
    expect(next.players[0].battleStats?.damageDealt).toBe(5);
  });
  it.each([
    ["mage", 7],
    ["archer", 8],
    ["paladin", 4],
  ] as const)(
    "usa el multiplicador y defensa de %s sin estados ni reacciones",
    (hero, amount) => {
      const game = encounter(hero);
      const foe = game.enemies[0];
      foe.resistance = 3;
      foe.defense = 1;
      if (hero === "mage")
        foe.effects = [{ kind: "freeze", remaining: 1, sourceId: "one" }];
      const next = phase(game, () => 90);
      expect(next.events.find((e) => e.kind === "COUNTER")?.amount).toBe(
        amount,
      );
      expect(next.enemies[0].hp).toBe(100 - amount);
      expect(
        next.events.some((e) =>
          ["REACTION", "STATUS_APPLIED"].includes(e.kind),
        ),
      ).toBe(false);
    },
  );
  it("acredita una baja y abre el cofre cuando cae el último agresor", () => {
    const game = encounter();
    game.enemies[0].hp = game.enemies[0].maxHp = 2;
    game.chests.push({
      id: "cache",
      x: 0,
      y: 0,
      opened: false,
      itemDefinition: "potion",
    });
    const next = phase(game, () => 90);
    expect(next.enemies[0].hp).toBe(0);
    expect(next.players[0].battleStats).toMatchObject({
      kills: 1,
      damageDealt: 2,
    });
    expect(next.chests[0].opened).toBe(true);
    expect(next.events.filter((e) => e.kind === "LOOT")).toHaveLength(1);
    expect(next.items[next.chests[0].lootId!]).toBeDefined();
  });
});
