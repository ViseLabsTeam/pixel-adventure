import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  createLab,
  enableDungeon,
  resolve,
  runLab,
  validateStage,
  validateCombat,
  type Action,
  type ClassId,
  type Game,
} from "./index";
import { strikePower, incomingStrike } from "./tactical-balance";
import { dungeonAttackBonus } from "./dungeon";

function run(g: Game, action: Action, id: string | null = null) {
  const next = resolve(
    g,
    id,
    action,
    prototype,
    (n) => (n === 20 ? 20 : 1),
    g.wheel?.startsAt ?? 1000,
  );
  const saved: Game = JSON.parse(JSON.stringify(next));
  validateStage(saved, prototype);
  validateCombat(saved, prototype);
  return saved;
}

function start(first: ClassId = "mage") {
  let g = createGame("traps", "ABC234", prototype);
  enableDungeon(g, prototype, 1, "normal");
  g.tactical = true;
  g = addPlayer(g, "a", "Ada", first, prototype);
  g = addPlayer(
    g,
    "b",
    "Bea",
    first === "warrior" ? "mage" : "warrior",
    prototype,
  );
  return run(g, { type: "START" });
}

it.each([
  ["mage", 0.95, 25],
  ["necromancer", 0.85, 25],
  ["archer", 0.9, 25],
  ["bard", 0.9, 23],
  ["warrior", 1, 20],
  ["paladin", 1, 20],
  ["druid", 1, 20],
] as const)(
  "ajusta los golpes de %s solo en combate táctico",
  (kind, mult, received) => {
    const g = start(kind),
      p = g.players[0];
    const power = p.stats.damageMultiplier!;
    expect(strikePower(g, p)).toBeCloseTo(power * mult);
    expect(incomingStrike(g, p, 20)).toBe(received);
    expect(incomingStrike(g, p, 0)).toBe(0);
    delete g.tactical;
    expect(strikePower(g, p)).toBe(power);
    expect(incomingStrike(g, p, 20)).toBe(20);
  },
);

it.each([
  [2, 100, 0],
  [3, 120, 0],
  [4, 140, 0],
  [5, 160, 1],
  [6, 180, 1],
])(
  "aplica el ajuste de la expedición y el laboratorio con %i viajeros",
  (size, hp, attack) => {
    let g = createGame("company", "ABC234", prototype);
    enableDungeon(g, prototype, 1, "normal");
    g.tactical = true;
    for (const id of (
      ["mage", "warrior", "paladin", "druid", "bard", "archer"] as const
    ).slice(0, size))
      g = addPlayer(g, id, id, id, prototype);
    g = run(g, { type: "START" });
    expect(g.dungeon?.balance).toBe(2);
    expect(g.dungeon?.difficulty?.enemyHpPercent ?? 100).toBe(hp);
    expect(g.dungeon?.difficulty?.enemyAttack ?? 0).toBe(attack);
    expect(g.enemies).toHaveLength(size * 3);
    const first = g.enemies[0];
    const lab = createLab(
      {
        stage: 1,
        room: 1,
        challenge: "normal",
        traps: false,
        heroes: g.players.map(({ classId, x, y, resource }) => ({
          classId,
          x,
          y,
          resource,
          hpPercent: 100,
        })),
        enemies: [
          {
            kind: first.archetypeId!,
            x: first.x,
            y: first.y,
            hpPercent: 100,
            light: false,
          },
        ],
      },
      prototype,
      () => 1,
    );
    expect(lab.enemies[0].maxHp).toBe(first.maxHp);
    for (const fight of [g, lab]) {
      expect(dungeonAttackBonus(fight, fight.enemies[0])).toBe(attack - 2);
      expect(
        dungeonAttackBonus(fight, { ...first, archetypeId: "final-boss" }),
      ).toBe(Math.ceil((size - 2) / 2));
      fight.dungeon!.room = 2;
      expect(dungeonAttackBonus(fight, fight.enemies[0])).toBe(attack);
      fight.dungeon!.room = 1;
      fight.dungeon!.challenge = "dificil";
      expect(dungeonAttackBonus(fight, fight.enemies[0])).toBe(attack);
    }
  },
);

it("recupera una sala anterior con sus golpes originales y rechaza una versión desconocida", () => {
  const g = start();
  delete g.dungeon!.balance;
  validateStage(g, prototype);
  validateCombat(g, prototype);
  expect(strikePower(g, g.players[0])).toBeCloseTo(
    g.players[0].stats.damageMultiplier! * 0.85,
  );
  expect(dungeonAttackBonus(g, g.enemies[0])).toBe(0);
  Object.assign(g.dungeon!, { balance: 3 });
  expect(() => validateStage(g, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
});

it.each([
  ["hit", 50, 6],
  ["hit", 96, 2],
  ["miss", 50, 0],
] as const)(
  "Raíces ancestrales con %s y aliado al %i por ciento cura %i PV",
  (attack, hpPercent, healing) => {
    const dice = () => 1;
    // El blanco sobrevive para aislar la cura del aumento de PV por nivel.
    const rolls = { attack, defense: "dodge", d20: 6, d6: 1 } as const;
    const g = createLab(
      {
        stage: 1,
        room: 1,
        challenge: "normal",
        traps: false,
        heroes: [
          { classId: "druid", x: 1, y: 3, resource: 100, hpPercent: 100 },
          { classId: "warrior", x: 1, y: 4, resource: 100, hpPercent },
        ],
        enemies: [
          { kind: "sentinel", x: 2, y: 3, light: false, hpPercent: 100 },
        ],
      },
      prototype,
      dice,
    );
    const ready = runLab(
      g,
      g.players.map(({ id, x, y }) => ({ playerId: id, x, y })),
      rolls,
      prototype,
      dice,
    );
    const result = runLab(
      ready,
      [
        {
          playerId: "druid",
          order: { kind: "attack", ability: "special", targetId: "sentinel" },
        },
        { playerId: "warrior", order: { kind: "pass" } },
      ],
      rolls,
      prototype,
      dice,
    );
    expect(result.players[1].hp).toBe(g.players[1].hp + healing);
    expect(result.events.filter((e) => e.kind === "HEAL")).toMatchObject(
      healing
        ? [
            {
              actorId: "druid",
              targetId: "warrior",
              ability: "special",
              amount: healing,
            },
          ]
        : [],
    );
  },
);

it("reserva una sola poción por persona antes de confirmar sin gastar la orden", () => {
  let g = start();
  const p = g.players[1];
  p.hp = 1;
  const source = p.potions.find(Boolean)!;
  expect(source).toBeTruthy();
  const use = { type: "USE_ITEM", itemId: source } as const;
  g = run(g, use, p.id);
  expect(g.players[1].hp).toBeGreaterThan(1);
  expect(g.actionUsed).toBe(false);
  expect(() => run(g, use, p.id)).toThrow(
    expect.objectContaining({ code: "ACTION_USED" }),
  );
  g = run(g, { type: "PLAN_MOVE", x: p.x, y: p.y }, p.id);
  expect(() => run(g, use, p.id)).toThrow(
    expect.objectContaining({ code: "WRONG_PHASE" }),
  );
});

const advance = { type: "ADVANCE_PLAN" } as const;
function lastEnemy(g: Game) {
  Object.assign(g.enemies[0], { x: 3, y: 3, hp: 1 });
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  g = run(g, advance);
  g = run(g, advance);
  expect(g.plan!.orders[0].order.kind).toBe("attack");
  g = run(g, advance);
  expect(g.wheel?.kind).toBe("attack");
  return run(g, { type: "STOP_WHEEL" }, "a");
}

// Dos rivales a distancia de ataque permiten resolver la misión en una ronda.
// El resto de la sala se abrevia con lastEnemy, sin evaluar el balance.
function forgeRound(g: Game) {
  for (const [index, enemy] of g.enemies.entries()) {
    if (index > 1) enemy.hp = 0;
    else Object.assign(enemy, { x: 1 + index, y: 2 + index });
  }
  const support = g.dungeon!.quest!.kind === "support";
  g = run(g, advance);
  for (const [player, ally] of [
    ["a", "b"],
    ["b", "a"],
  ]) {
    g = run(
      g,
      {
        type: "PLAN_ATTACK",
        order: support
          ? { kind: "assist", mode: "boost", targetId: ally }
          : { kind: "pass" },
      },
      player,
    );
  }
  for (let i = 0; i < 20 && g.round === 1; i++) {
    g = g.wheel
      ? run(g, { type: "STOP_WHEEL" }, g.wheel.playerId)
      : run(g, advance);
  }
  expect(g.round).toBe(2);
  expect(g.dungeon!.quest!.progress).toBe(2);
  const rows = g.roundSummary!.heroes;
  expect(rows.map((r) => r.assists)).toEqual(support ? [1, 1] : [0, 0]);
  if (!support) expect(rows.reduce((n, r) => n + r.dodges, 0)).toBe(2);
  return g;
}

it("recupera las nueve salas con sus objetivos, votos y resúmenes hasta el Anfitrión y la revancha", () => {
  let g = start();
  const quests = [
    "triple",
    "combos",
    "flawless",
    "swift",
    "rescue",
    "flawless",
    "support",
    "dodge",
    "flawless",
  ];
  for (const [i, kind] of quests.entries()) {
    expect(g.stage).toBe(Math.floor(i / 3) + 1);
    expect(g.dungeon).toMatchObject({
      room: (i % 3) + 1,
      quest: {
        kind,
        progress: kind === "swift" || kind === "flawless" ? 1 : 0,
      },
    });
    expect(g.roundSummary).toBeUndefined();
    expect(g.plan).toMatchObject({
      step: "position",
      moves: [],
      orders: [],
      sprung: [],
    });
    expect(g.plan!.traps.length).toBeGreaterThan(0);
    if (kind === "support" || kind === "dodge") g = forgeRound(g);
    const coins = g.players.map((p) => p.coins ?? 0);
    const round = g.round;
    g = lastEnemy(g);
    expect(g.dungeon?.treasure).toBe(true);
    expect(g.plan).toBeUndefined();
    const summary = g.roundSummary;
    expect(summary).toMatchObject({
      round,
      heroes: [
        { playerId: "a", kills: 1, assists: 0, dodges: 0 },
        { playerId: "b", kills: 0, assists: 0, dodges: 0 },
      ],
    });
    const won = ["flawless", "swift", "support", "dodge"].includes(kind);
    expect(g.players.map((p) => p.coins ?? 0)).toEqual(
      coins.map((n) => n + Number(won)),
    );
    for (const p of g.players) {
      if (!p.inventory.includes(null))
        g = run(g, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
      g = run(g, { type: "OPEN_TREASURE", potion: null }, p.id);
      if (i < 8)
        g = run(
          g,
          { type: "ROAD_VOTE", accept: i === 0 || p.id === "a" },
          p.id,
        );
    }
    if (i === 8) expect(g.roadStop).toBeUndefined();
    else
      expect(g.roadStop?.council?.result).toBe(i === 0 ? "passed" : "declined");
    g = run(g, { type: "READY_ROOM" }, "b");
    expect(g.roundSummary).toEqual(summary);
    expect(g.status).toBe("ACTIVE");
    g = run(g, { type: "READY_ROOM" }, "a");
  }
  expect(g.status).toBe("WON");
  expect(g.roundSummary?.round).toBe(1);
  g = run(g, { type: "HOST_DUEL" });
  expect(g.plan?.step).toBe("position");
  expect(g.dungeon?.quest).toBeUndefined();
  expect(g.roundSummary).toBeUndefined();
  g = lastEnemy(g);
  expect(g.status).toBe("WON");
  expect(g.plan).toBeUndefined();
  expect(g.roundSummary?.heroes[0].kills).toBe(1);
  g = run(g, { type: "REMATCH" });
  expect(g.tactical).toBe(true);
  expect(g.status).toBe("LOBBY");
  expect(g.roundSummary).toBeUndefined();
  expect(g.players.map((p) => p.id)).toEqual(["a", "b"]);
  g = run(g, { type: "START" });
  expect(g.plan?.step).toBe("position");
  expect(g.dungeon?.quest).toEqual({ kind: "triple", progress: 0 });
});

it("no se puede forjar una orden para la ruleta en curso ni reenviar la del héroe anterior", () => {
  let g = start("archer");
  g = run(run(run(g, advance), advance), advance);
  expect(g.wheel?.kind).toBe("attack");
  g.plan!.orders[0].order = { kind: "pass" };
  expect(() => validateCombat(g, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
});
