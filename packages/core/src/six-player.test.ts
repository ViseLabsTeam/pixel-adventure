import { describe, it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  effectiveStats,
  enableDungeon,
  passiveState,
  resolve,
  validateStage,
  type Game,
  type Action,
} from "./index";

function lobby(stage: 0 | 1 | 2, size: number) {
  let game = createGame("six", "ABC234", prototype);
  if (stage) enableDungeon(game, prototype, stage);
  const party = [
    "paladin",
    "mage",
    "warrior",
    "archer",
    "druid",
    "bard",
  ] as const;
  for (const [slot, cls] of party.slice(0, size).entries()) {
    game = addPlayer(game, "id-" + slot, "Hero " + slot, cls, prototype);
  }
  return game;
}
function begin(stage: 0 | 1 | 2, size = 6) {
  return act(lobby(stage, size), { type: "START" }, null);
}
function act(game: Game, action: Action, actor = game.activePlayerId) {
  return resolve(game, actor, action, prototype, (sides) =>
    sides === 20 ? 20 : 1,
  );
}
function formation(game: Game) {
  const cells = new Set(game.players.map((p) => p.x + "," + p.y));
  expect(cells.size).toBe(game.players.length);
  for (const other of [
    ...game.map.walls,
    ...game.chests,
    ...game.interactables,
    ...game.enemies,
  ]) {
    expect(cells.has(other.x + "," + other.y)).toBe(false);
  }
  validateStage(game, prototype);
}

describe("grupo de seis viajeros", () => {
  it.each([0, 1, 2] as const)(
    "respeta posiciones, iniciativa y equipo independiente en escenario %i",
    (stage) => {
      let game = begin(stage);
      formation(game);
      for (const p of game.players) {
        const gear = Object.values(game.items).filter(
          (item) => item.ownerId === p.id,
        );
        expect(gear).toHaveLength(prototype.starterItems[p.classId].length);
        expect(game.activePlayerId).toBe(p.id);
        game = act(game, { type: "END_TURN" });
      }
      expect(game.round).toBe(2);
      expect(game.activePlayerId).toBe("id-0");
    },
  );
  it("en un guardado anterior dos paladines mantienen su protección más fuerte", () => {
    const game = begin(1);
    [
      [1, 3],
      [1, 2],
      [0, 3],
      [1, 4],
      [2, 3],
      [2, 5],
    ].forEach(([x, y], slot) => Object.assign(game.players[slot], { x, y }));
    // Compatibilidad con la política anterior, que admitía dos paladines.
    const prior = createGame("legacy", "ABC234", prototype);
    enableDungeon(prior, prototype, 1);
    const second = addPlayer(prior, "id-4", "Hero 4", "paladin", prototype);
    for (const [id, item] of Object.entries(game.items))
      if (item.ownerId === "id-4") delete game.items[id];
    Object.assign(game.items, second.items);
    game.players[4] = { ...second.players[0], slot: 4, x: 2, y: 3 };
    game.players[0].resource = 100;
    expect(passiveState(game, game.players[0])).toMatchObject({
      kind: "paladin",
      allyIds: ["id-1", "id-2", "id-3", "id-4"],
    });
    const ward = act(game, { type: "CAST_PALADIN", ability: "special" });
    expect(ward.players.map((p) => p.consecratedBuff?.percent)).toEqual([
      75,
      25,
      25,
      25,
      25,
      undefined,
    ]);
    expect(ward.players[4].resource).toBe(game.players[4].resource);
    expect(ward.players[4].consecratedBuff?.sourcePlayerId).toBe(
      game.players[0].id,
    );
    let next = ward;
    for (let i = 0; i < 4; i++) next = act(next, { type: "END_TURN" });
    next.players[4].resource = 100;
    const both = act(next, { type: "CAST_PALADIN", ability: "special" });
    for (const slot of [0, 4]) {
      expect(both.players[slot].consecratedBuff).toMatchObject({
        percent: 75,
        sourcePlayerId: game.players[slot].id,
      });
    }
  });
});

function advance(game: Game) {
  const target = game.enemies[0];
  Object.assign(target, { hp: 1, x: 2, y: 3 });
  for (const enemy of game.enemies.slice(1)) enemy.hp = 0;
  game = act(game, { type: "ATTACK", targetId: target.id });
  game = act(game, { type: "ROLL_ATTACK_D6" });
  expect(game.dungeon?.treasure).toBe(true);
  for (const p of game.players) {
    if (!p.inventory.includes(null))
      game = act(game, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
    game = act(game, { type: "OPEN_TREASURE", potion: null }, p.id);
    const id = p.id + ":treasure:" + game.stage + ":" + game.dungeon!.room;
    expect(game.items[id]).toMatchObject({
      ownerId: p.id,
      gear: { set: { id: p.classId } },
    });
    expect(Object.values(game.players[p.slot].equipment)).toContain(id);
  }
  expect(game.dungeon?.claimed).toHaveLength(game.players.length);
  for (const p of game.players) {
    expect(game.status).toBe("ACTIVE");
    expect(game.dungeon?.ready).toHaveLength(p.slot);
    game = act(game, { type: "READY_ROOM" }, p.id);
  }
  validateStage(game, prototype);
  return game;
}

describe("dificultad de la expedición", () => {
  const templates = [
    prototype.finalBoss,
    ...prototype.enemies,
    ...prototype.sanctuary.enemies,
    ...prototype.forgeEnemies,
  ];

  it.each([
    [2, 100, 100, 0, 0],
    [3, 130, 140, 0, 1],
    [4, 160, 180, 1, 1],
    [5, 190, 220, 1, 2],
    [6, 220, 260, 2, 2],
  ])(
    "con %i héroes escala las nueve salas sin alterar XP, posiciones ni premios",
    (players, enemyHpPercent, bossHpPercent, enemyAttack, bossAttack) => {
      let game = begin(1, players);
      const expected =
        players === 2
          ? undefined
          : { players, enemyHpPercent, bossHpPercent, enemyAttack, bossAttack };
      for (let room = 1; room <= 9; room++) {
        formation(game);
        expect(game.dungeon?.difficulty).toEqual(expected);
        expect(game.enemies).toHaveLength(players * 3);
        for (const enemy of game.enemies) {
          const base = templates.find(
            (t) => t.archetypeId === enemy.archetypeId,
          )!;
          const boss = ["final-boss", "selene", "varkhul"].includes(enemy.id);
          const percent = boss ? bossHpPercent : enemyHpPercent;
          const hp = enemy.id.startsWith("squad-")
            ? Math.round(base.maxHp / 2)
            : Math.round((base.maxHp * percent) / 100);
          expect(enemy).toMatchObject({ hp, maxHp: hp });
        }
        if (game.stage === 1 && game.dungeon!.room === 3) {
          // La maga es la única en pie. Mantener el grupo original y
          // distinguir el bono del rey del de su guardia más la brujería.
          const combat = structuredClone(game);
          const mage = combat.players[1];
          for (const p of combat.players) if (p !== mage) p.hp = 0;
          Object.assign(mage, { x: 5, y: 3 });
          combat.activePlayerId = mage.id;
          for (const e of combat.enemies) {
            e.movement = 0;
            if (e.id.startsWith("squad-")) e.hp = 0;
          }
          const result = act(combat, { type: "END_TURN" });
          const recent = result.events.slice(combat.events.length);
          const amount = (id: string) =>
            recent.find((e) => e.kind === "ENEMY" && e.actorId === id)?.amount;
          const base = 20 - effectiveStats(combat, mage).defense;
          expect(amount("final-boss")).toBe(base + bossAttack);
          // Los dos guardias flanquean a la maga desde (5,2) y (5,4).
          const hex = 2,
            flank = 2;
          expect(amount("royal-guard-1")).toBe(
            base + enemyAttack + hex + flank,
          );
          expect(recent.find((e) => e.kind === "HAZARD")).toMatchObject({
            amount: 4,
          });
          expect(result.dungeon?.difficulty).toEqual(expected);
        }
        const xp = game.players[0].progress!.xp;
        const thresholds = prototype.progression.levelThresholds;
        const nextXp = thresholds.find((v) => v > xp) ?? xp;
        game = advance(game);
        expect(game.players.every((p) => p.progress?.xp === nextXp)).toBe(true);
      }
      expect(game.status).toBe("WON");
      expect(game.dungeon?.ready).toHaveLength(players);
    },
  );

  it("mantiene el mapa abierto y el lobby sin escalado y aplica el ajuste al iniciar en el Santuario", () => {
    const open = lobby(0, 6);
    expect(act(open, { type: "START" }, null).enemies).toEqual(open.enemies);
    const waiting = lobby(2, 5);
    expect(waiting.dungeon?.difficulty).toBeUndefined();
    expect(waiting.enemies).toEqual(lobby(2, 2).enemies);
    const game = act(waiting, { type: "START" }, null);
    expect(game.dungeon?.difficulty?.players).toBe(5);
    expect(game.enemies[0].hp).toBe(Math.round(waiting.enemies[0].maxHp * 1.9));
    validateStage(game, prototype);
  });

  it("conserva la vida de una sala anterior y ajusta recién al entrar en la siguiente", () => {
    const legacy = begin(1);
    delete legacy.dungeon!.difficulty;
    delete legacy.dungeon!.formation;
    delete legacy.dungeon!.encounterSeed;
    legacy.enemies = lobby(1, 2).enemies;
    legacy.enemies[0].hp = 7;
    validateStage(legacy, prototype);
    const next = act(legacy, { type: "END_TURN" });
    expect(next.enemies).toEqual(legacy.enemies);
    expect(next.dungeon?.difficulty).toBeUndefined();
    expect(next.dungeon?.formation).toBeUndefined();
    const second = advance(legacy);
    expect(second.dungeon?.formation).toBe(2);
    expect(second.dungeon?.encounterSeed).toBe(1);
    expect(second.enemies).toHaveLength(18);
    expect(second.dungeon?.difficulty?.players).toBe(6);
    expect(second.enemies[0].hp).toBe(
      Math.round(advance(begin(1, 2)).enemies[0].hp * 2.2),
    );
  });

  it("rechaza alterar los refuerzos, el tamaño de la expedición o la vida máxima", () => {
    const valid = begin(1, 4);
    const reject = (g: Game) =>
      expect(() => validateStage(g, prototype)).toThrow(
        expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
      );
    for (const key of [
      "players",
      "enemyHpPercent",
      "bossHpPercent",
      "enemyAttack",
      "bossAttack",
    ] as const) {
      const changed = structuredClone(valid);
      changed.dungeon!.difficulty![key]++;
      reject(changed);
    }
    const changed = structuredClone(valid);
    changed.enemies[0].maxHp++;
    reject(changed);
    const missing = structuredClone(valid);
    missing.enemies.pop();
    reject(missing);
    const duplicate = structuredClone(valid);
    duplicate.enemies[3].id = duplicate.enemies[2].id;
    reject(duplicate);
    const forged = structuredClone(valid);
    forged.enemies[3].range++;
    reject(forged);
    const swapped = structuredClone(valid);
    [swapped.enemies[1], swapped.enemies[2]] = [
      swapped.enemies[2],
      swapped.enemies[1],
    ];
    reject(swapped);
    const unmarked = structuredClone(valid);
    delete unmarked.dungeon!.formation;
    reject(unmarked);
    const invalidVersion = structuredClone(valid);
    Object.assign(invalidVersion.dungeon!, { formation: 3 });
    reject(invalidVersion);
    delete valid.dungeon!.difficulty;
    reject(valid);
  });
});
