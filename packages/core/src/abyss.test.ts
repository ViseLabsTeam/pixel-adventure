import { it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableAbyss,
  enableDungeon,
  resolve,
  validateCombat,
  validateStage,
  type Game,
  type Action,
} from "./index";
import { clearRoom } from "./dungeon";
import { waveCleared } from "./abyss";

function load(game: Game) {
  const g: Game = JSON.parse(JSON.stringify(game));
  validateStage(g, prototype);
  validateCombat(g, prototype);
  return g;
}
function run(g: Game, action: Action, player: string | null = null) {
  return load(
    resolve(
      g,
      player,
      action,
      prototype,
      (s) => (s === 20 ? 18 : 1),
      g.wheel?.startsAt ?? 1000,
    ),
  );
}
function start() {
  let g = createGame("abyss", "AB2345", prototype);
  enableDungeon(g, prototype, 1, "normal");
  g.tactical = true;
  enableAbyss(g);
  for (const id of ["warrior", "mage"] as const)
    g = load(addPlayer(g, id, id, id, prototype));
  return run(g, { type: "START" });
}
function clear(g: Game) {
  const copy = structuredClone(g);
  for (const e of copy.enemies) e.hp = 0;
  delete copy.plan;
  clearRoom(copy);
  waveCleared(copy);
  return load(copy);
}
function ready(g: Game) {
  for (const p of g.players) g = run(g, { type: "READY_ROOM" }, p.id);
  return g;
}
const vote = (g: Game, id: string, curse: "fury" | "hide" | "famine") =>
  run(g, { type: "ABYSS_VOTE", curse }, id);
const buy = (g: Game, service: "weapon" | "chest" | "mana" | "heal") =>
  run(g, { type: "ABYSS_BUY", service }, "warrior");
const advance = (g: Game) => run(g, { type: "ADVANCE_PLAN" });

it("avanza tras una ausencia con o sin voto previo y respeta el desempate", () => {
  let g = start();
  for (let i = 1; i < 10; i++) g = ready(clear(g));
  const camp = clear(g);
  const skip = { type: "READY_ABSENT", playerId: "warrior" } as const;
  expect(() => run(camp, skip, "mage")).toThrow(/mesa/);
  expect(() => run(camp, skip)).toThrow(/votos/);
  const voted = vote(camp, "mage", "famine");
  expect(() => run(voted, { type: "READY_ROOM" }, "mage")).toThrow(/votos/);
  const absent = run(voted, skip);
  expect(absent.abyss?.votes).toEqual(voted.abyss!.votes);
  const invalid = structuredClone(absent);
  invalid.abyss!.votes = [];
  expect(() => load(invalid)).toThrow();
  expect(absent.abyss?.purchases).toEqual([]);
  const next = run(absent, { type: "READY_ROOM" }, "mage");
  expect(next.abyss?.wave).toBe(11);
  expect(next.abyss?.curses.famine).toBe(1);
  expect(next.dungeon?.absent).toBeUndefined();
  const prior = run(camp, { type: "ABYSS_VOTE", curse: "hide" }, "warrior");
  const second = run(
    run(prior, skip),
    { type: "ABYSS_VOTE", curse: "fury" },
    "mage",
  );
  expect(run(second, { type: "READY_ROOM" }, "mage").abyss?.curses.hide).toBe(
    1,
  );
});

function finishFirstEnemy(g: Game) {
  const enemy = g.enemies[0];
  Object.assign(enemy, { x: 2, y: 3, hp: 1 });
  const order = run(
    advance(g),
    {
      type: "PLAN_ATTACK",
      order: { kind: "attack", ability: "basic", targetId: enemy.id },
    },
    "warrior",
  );
  return run(advance(advance(order)), { type: "STOP_WHEEL" }, "warrior");
}

it("abatir al jefe de la quinta oleada liquida la escolta y entrega una sola recompensa", () => {
  let g = start();
  for (let i = 1; i < 5; i++) g = ready(clear(g));
  expect(g.dungeon?.room).toBe(3);
  expect(g.enemies.length).toBeGreaterThan(1);
  expect(g.enemies.every((enemy) => enemy.hp > 0)).toBe(true);
  const after = finishFirstEnemy(g);
  expect(after.enemies.every((enemy) => enemy.hp === 0)).toBe(true);
  expect(after.dungeon?.treasure).toBe(true);
  expect(after.plan).toBeUndefined();
  expect(after.wheel).toBeUndefined();
  expect(after.dungeon?.quest).toEqual({ kind: "flawless", progress: 1 });
  expect(after.events.filter((e) => e.kind === "QUEST_REWARD")).toHaveLength(1);
  expect(after.players[1].coins).toBe(g.players[1].coins! + 3 + 1);
  expect(ready(after).abyss?.wave).toBe(6);
});

it("la última baja real entrega oro y talentos, sin cofre ni Consejo, y conserva los PV entre oleadas", () => {
  let g = start();
  g.players[1].hp = 5;
  for (const e of g.enemies) e.hp = 0;
  g = finishFirstEnemy(g);
  expect(g.dungeon?.treasure).toBe(true);
  expect(g.players[1].coins).toBe(1);
  expect(g.players[1].progress!.xp).toBeGreaterThan(0);
  expect(g.roadStop).toBeUndefined();
  for (const command of [
    { type: "OPEN_TREASURE", potion: null },
    { type: "ROAD_VOTE", accept: true },
    { type: "TAKE_CHARM", kind: "stride" },
  ] as const)
    expect(() => run(g, command, "mage")).toThrow();
  expect(() => vote(g, "mage", "hide")).toThrow();
  expect(() => buy(g, "heal")).toThrow();
  const next = ready(g);
  expect(next.abyss?.wave).toBe(2);
  expect(next.players[1].hp).toBe(g.players[1].hp);
  expect(next.plan?.step).toBe("position");
});
it("descansa cada tres, visita cada puesto una vez y vuelve a combatir con la runa", () => {
  let g = ready(clear(ready(clear(start()))));
  const hero = g.players[0];
  hero.hp = 1;
  hero.resource = 0;
  g = clear(g);
  expect(g.players[0].hp).toBe(1 + Math.ceil(hero.stats.maxHp / 2));
  expect(() =>
    buy({ ...g, players: g.players.map((p) => ({ ...p, coins: 0 })) }, "mana"),
  ).toThrow();
  g.players[0].coins = 5;
  g = buy(g, "weapon");
  expect(() => buy(g, "chest")).toThrow();
  g = buy(g, "mana");
  expect(() => buy(g, "heal")).toThrow();
  expect(g.players[0].coins).toBe(0);
  expect(g.players[0].resource).toBe(150);
  g = ready(g);
  expect(g.players[0].rune).toBe(g.players[0].equipment.weapon);
  expect(g.abyss?.purchases).toEqual([]);
  expect(() => buy(g, "heal")).toThrow();
});
it("continúa más allá de las Forjas y combina campamento, jefe y votación sin deshacer maldiciones", () => {
  let g = start();
  for (let wave = 1; wave <= 30; wave++) {
    expect(g.abyss?.wave).toBe(wave);
    expect(g.dungeon?.room === 3).toBe(wave % 5 === 0);
    g = clear(g);
    if (wave % 10 === 0) {
      expect(() => run(g, { type: "READY_ROOM" }, "mage")).toThrow();
      g = vote(g, "mage", "fury");
      expect(() => vote(g, "mage", "hide")).toThrow();
      g = vote(
        g,
        "warrior",
        wave === 10 ? "hide" : wave === 20 ? "famine" : "fury",
      );
      if (wave === 30) g = buy(g, "chest");
    }
    g = ready(g);
    expect(g.status).toBe("ACTIVE");
  }
  expect(g.abyss?.curses).toEqual({ hide: 1, famine: 1, fury: 1 });
  expect(g.abyss?.wave).toBe(31);
});
it("rechaza oleadas, maldiciones, votos o compras manipuladas", () => {
  const g = start();
  for (const change of [
    { wave: 0 },
    { wave: 4 },
    { curses: { fury: 1, hide: 0, famine: 0 } },
    { votes: [{ playerId: "mage", curse: "hide" }] },
    { purchases: [{ playerId: "mage", service: "mana" }] },
  ]) {
    expect(() =>
      load({ ...g, abyss: { ...g.abyss!, ...change } as Game["abyss"] }),
    ).toThrow();
  }
  const standard = { ...clear(g), abyss: undefined };
  expect(() => vote(standard, "mage", "hide")).toThrow();
  expect(() => buy(standard, "mana")).toThrow();
});
