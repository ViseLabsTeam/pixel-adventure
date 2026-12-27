import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateCombat,
  validateStage,
  type Action,
  type ClassId,
  type Game,
} from "./index";
import { addEvent } from "./combat";
import { applyEffect } from "./status-effects";
import { advanceQuest, startQuest } from "./side-quest";

function reload(game: Game) {
  const saved: Game = JSON.parse(JSON.stringify(game));
  validateStage(saved, prototype);
  validateCombat(saved, prototype);
  return saved;
}
function run(game: Game, action: Action, actor: string | null = null) {
  return reload(
    resolve(
      game,
      actor,
      action,
      prototype,
      () => 1,
      game.wheel?.startsAt ?? 1000,
    ),
  );
}
function start(
  stage: 1 | 2 = 1,
  partner: ClassId = "mage",
  challenge: "normal" | "hardcore" = "normal",
) {
  let g = createGame("quest", "ABC234", prototype);
  enableDungeon(g, prototype, stage, challenge);
  g.tactical = true;
  for (const id of ["warrior", partner] as const)
    g = addPlayer(g, id, id, id, prototype);
  return run(g, { type: "START" });
}
const advance = (game: Game) => run(game, { type: "ADVANCE_PLAN" });
const reward = (game: Game) =>
  game.events.filter((e) => e.kind === "QUEST_REWARD");

function finish(game: Game, count = 1) {
  const g = structuredClone(game);
  g.players[0].resource = prototype.resource.max;
  for (const e of g.enemies) e.hp = 0;
  g.enemies
    .slice(0, count)
    .forEach((e, i) => Object.assign(e, { hp: 1, x: 2 + i, y: 3 }));
  const queued = run(
    advance(g),
    {
      type: "PLAN_ATTACK",
      order: {
        kind: "attack",
        ability: count > 1 ? "ultimate" : "basic",
        targetId: g.enemies[0].id,
      },
    },
    "warrior",
  );
  const hit = run(advance(advance(queued)), { type: "STOP_WHEEL" }, "warrior");
  expect(hit.dungeon?.treasure).toBe(true);
  return hit;
}

function nextRoom(game: Game) {
  let g = game;
  for (const p of game.players) {
    g = run(g, { type: "OPEN_TREASURE", potion: null }, p.id);
    g = run(g, { type: "READY_ROOM" }, p.id);
  }
  return g;
}

it("cuenta tres bajas en una orden y paga una sola vez, incluso al reabrir el guardado", () => {
  const game = start();
  game.players[1].coins = 50;
  const win = finish(game, 3);
  expect(win.dungeon?.quest).toEqual({ kind: "triple", progress: 3 });
  expect(win.roundSummary?.heroes[0].kills).toBe(3);
  expect(win.players.map((p) => p.coins)).toEqual([1, 50]);
  expect(reward(win)).toHaveLength(1);
  expect(game.dungeon?.quest?.progress).toBe(0);
  const next = nextRoom(reload(win));
  expect(next.roundSummary).toBeUndefined();
  expect(next.players.map((p) => p.coins)).toEqual([
    1 + prototype.treasureCoins,
    50,
  ]);
  expect(reward(next)).toHaveLength(1);
  expect(next.dungeon?.quest).toEqual({ kind: "combos", progress: 0 });
});

it("reinicia las bajas parciales, conserva la meta y no paga tras una derrota", () => {
  const game = start();
  for (const count of [2, 3]) {
    const next = structuredClone(game);
    next.players[0].battleStats!.kills = count;
    next.round++;
    advanceQuest(game, next);
    expect(next.dungeon?.quest?.progress).toBe(count === 2 ? 0 : 3);
    expect(reward(next)).toHaveLength(0);
    const lost = structuredClone(next);
    lost.status = "LOST";
    advanceQuest(next, lost);
    expect(reward(lost)).toHaveLength(0);
    expect(lost.players[0].coins ?? 0).toBe(0);
  }
});

it("cuenta solo eventos nuevos de combo y elige una alternativa si falta la pareja", () => {
  const g = nextRoom(finish(start(1, "necromancer")));
  expect(g.dungeon?.quest?.kind).toBe("combos");
  g.round = 2;
  addEvent(g, "COMBO_EMBERS", "Sala anterior");
  const one = structuredClone(g);
  addEvent(one, "COMBO_SHATTER", "Combo");
  advanceQuest(g, one);
  expect(one.dungeon?.quest?.progress).toBe(1);
  const two = reload(one);
  addEvent(two, "COMBO_SHATTER", "Combo");
  advanceQuest(one, two);
  expect(two.dungeon?.quest?.progress).toBe(2);
  expect(reward(two)).toHaveLength(0);
  expect(reward(finish(two))).toHaveLength(1);
  const fallback = nextRoom(finish(start(1, "archer")));
  expect(fallback.dungeon?.quest?.kind).toBe("swift");
});

it("paga si el ataque con el segundo combo termina la sala en la misma revisión", () => {
  const g = nextRoom(finish(start()));
  expect(g.dungeon?.quest?.kind).toBe("combos");
  g.dungeon!.quest!.progress = 1;
  expect(() => reload(g)).toThrow();
  g.round = 2;
  applyEffect(g.enemies[0], "freeze", "mage");
  const end = finish(reload(g));
  expect(end.events.some((e) => e.kind === "COMBO_ICE")).toBe(true);
  expect(end.roundSummary).toMatchObject({ round: 2, combos: 1 });
  expect(end.dungeon!.quest!.progress).toBe(2);
  expect(reward(end)).toHaveLength(1);
  expect(end.players[0].coins).toBe(g.players[0].coins! + 1);
});

it("paga hasta la cuarta ronda inclusive y no concede la misión en la quinta", () => {
  const fourth = start(2);
  fourth.round = 4;
  expect(fourth.dungeon?.quest?.kind).toBe("swift");
  expect(reward(finish(fourth))).toHaveLength(1);
  const fifth = structuredClone(fourth);
  fifth.round++;
  advanceQuest(fourth, fifth);
  expect(fifth.dungeon?.quest?.progress).toBe(0);
  expect(reward(finish(fifth))).toHaveLength(0);
});

function rescue(game: Game) {
  game.players[1].hp = 1;
  const trap = run(game, { type: "PLAN_MOVE", x: 2, y: 3 }, "mage");
  const fallen = advance(trap);
  expect(fallen.players[1].hp).toBe(0);
  const order = run(
    fallen,
    { type: "PLAN_ATTACK", order: { kind: "revive", targetId: "mage" } },
    "warrior",
  );
  return advance(order);
}

it("registra al rescatado tras resolver la orden y evita la misión con muerte súbita", () => {
  const g = nextRoom(finish(start(2)));
  expect(g.dungeon?.quest).toEqual({ kind: "rescue", progress: 0 });
  const saved = rescue(g);
  expect(saved.dungeon?.quest?.progress).toBe(1);
  expect(reward(saved)).toEqual(reward(g));
  for (const enemy of saved.enemies) enemy.hp = 0;
  const won = advance(saved);
  expect(won.dungeon?.treasure).toBe(true);
  expect(reward(won)).toHaveLength(reward(g).length + 1);
  expect(won.players[1].coins).toBe(saved.players[1].coins! + 1);
  const hardcore = nextRoom(finish(start(2, "mage", "hardcore")));
  expect(hardcore.dungeon?.quest?.kind).toBe("triple");
});

it("una baja por trampa invalida el objetivo del jefe aunque el aliado se levante", () => {
  const boss = nextRoom(finish(nextRoom(finish(start()))));
  expect(boss.dungeon?.quest).toEqual({ kind: "flawless", progress: 1 });
  const saved = rescue(boss);
  expect(saved.players[1].hp).toBeGreaterThan(0);
  expect(saved.dungeon?.quest?.progress).toBe(0);
  saved.enemies[0].hp = 0;
  const won = advance(saved);
  expect(won.dungeon?.treasure).toBe(true);
  expect(reward(won)).toEqual(reward(boss));
});

it("rechaza un contador adulterado y deja intactas las salas antiguas y el laboratorio", () => {
  const game = start();
  game.dungeon!.quest = { kind: "triple", progress: 3 };
  expect(() => reload(game)).toThrow();
  game.dungeon!.quest = { kind: "rescue", progress: 0 };
  expect(() => reload(game)).toThrow();
  delete game.dungeon!.quest;
  const old = finish(reload(game), 3);
  expect(old.dungeon?.quest).toBeUndefined();
  expect(reward(old)).toHaveLength(0);
  expect(nextRoom(old).dungeon?.quest?.kind).toBe("combos");
  game.labDamage = [];
  startQuest(game, false);
  expect(game.dungeon?.quest).toBeUndefined();
});
