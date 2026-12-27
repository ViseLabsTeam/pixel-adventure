import { describe, expect, it } from "vitest";
import { prototype, spawnEnemy } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  type Action,
  type Content,
  type Game,
} from "./index";
import {
  dungeonAttackBonus,
  prepareDungeonEnemies,
  type Challenge,
} from "./dungeon";
import { enemyRole } from "./enemy-tactics";
import { applyEffect } from "./status-effects";

const party = [
  "mage",
  "warrior",
  "bard",
  "druid",
  "archer",
  "paladin",
] as const;
const dice = (sides: number) => (sides === 20 ? 20 : 1);

function lobby(challenge: Challenge, count = 2, stage: 1 | 2 = 1) {
  let g = createGame("challenge", "ABC234", prototype);
  enableDungeon(g, prototype, stage, challenge);
  for (const cls of party.slice(0, count))
    g = addPlayer(g, cls, cls, cls, prototype);
  return g;
}
function act(g: Game, action: Action, actor = g.activePlayerId, now = 1000) {
  return resolve(g, actor, action, prototype, dice, now);
}
const begin = (challenge: Challenge, count = 2, stage: 1 | 2 = 1) =>
  act(lobby(challenge, count, stage), { type: "START" }, null);
const end = (g: Game) => act(g, { type: "END_TURN" });

function lastHit(game: Game) {
  const target = game.enemies[0];
  Object.assign(target, { x: 2, y: 3, hp: 1 });
  for (const e of game.enemies.slice(1)) e.hp = 0;
  const g = act(game, { type: "ATTACK", targetId: target.id });
  return act(g, { type: "STOP_WHEEL" }, g.activePlayerId, g.wheel!.startsAt);
}
function advance(game: Game) {
  let next = lastHit(game);
  expect(next.dungeon?.treasure).toBe(true);
  for (const p of next.players) {
    if (!p.inventory.includes(null))
      next = act(next, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
    next = act(next, { type: "OPEN_TREASURE", potion: null }, p.id);
    next = act(next, { type: "READY_ROOM" }, p.id);
  }
  validateStage(next, prototype);
  return next;
}

function checkFormation(game: Game) {
  expect(game.dungeon?.formation).toBe(2);
  expect(game.dungeon?.encounterSeed).toEqual(expect.any(Number));
  const all = [...game.players, ...game.enemies, ...game.map.walls];
  expect(new Set(all.map(({ x, y }) => x + "," + y)).size).toBe(all.length);
  expect(
    game.enemies.every(
      ({ x, y }) =>
        x >= 0 && y >= 0 && x < game.map.width && y < game.map.height,
    ),
  ).toBe(true);
  const group = (role: ReturnType<typeof enemyRole>) =>
    game.enemies.filter((e) => enemyRole(e) === role);
  expect(group("boss")).toHaveLength(game.dungeon?.room === 3 ? 1 : 0);
  if (game.dungeon?.room === 3) expect(enemyRole(game.enemies[0])).toBe("boss");
  const tanks = group("tank");
  expect(tanks.some((e) => e.x === 4 && e.y === 3)).toBe(true);
  expect(tanks.every((e) => e.x >= 4 && e.x <= 5)).toBe(true);
  const front = Math.max(...tanks.map((e) => e.x));
  for (const role of ["support", "ranged"] as const) {
    const rear = group(role);
    expect(rear.length).toBeGreaterThan(0);
    expect(rear.every((e) => e.x >= 6 && e.x > front)).toBe(true);
  }
  const rogues = group("rogue");
  expect(rogues.length).toBeGreaterThan(0);
  expect(
    rogues.every((e) => e.id.startsWith("royal-") || Math.abs(e.y - 3) >= 2),
  ).toBe(true);
  if (rogues.length > 1) {
    expect(rogues.some((e) => e.y < 3)).toBe(true);
    expect(rogues.some((e) => e.y > 3)).toBe(true);
  }
  validateStage(game, prototype);
}

describe("sorteo de la expedición", () => {
  it("recupera la formación 2 sin semilla hasta la próxima fase", () => {
    const legacy = begin("normal");
    delete legacy.dungeon!.encounterSeed;
    const troops = [
      spawnEnemy("sentinel", 4, 2, "squad-1-1-1"),
      spawnEnemy("goblin", 5, 1, "squad-1-1-2"),
      spawnEnemy("goblin-archer", 6, 4, "squad-1-1-3"),
      spawnEnemy("wisp", 7, 3, "squad-1-1-4"),
    ];
    for (const e of troops) e.hp = e.maxHp = Math.round(e.maxHp / 2);
    legacy.enemies = [...lobby("normal").enemies, ...troops];
    Object.assign(legacy.enemies[0], { x: 3, hp: 2 });
    validateStage(legacy, prototype);
    const next = end(legacy);
    expect(next.enemies).toEqual(legacy.enemies);
    expect(next.dungeon).not.toHaveProperty("encounterSeed");
    checkFormation(advance(legacy));
  });

  it("sortea al iniciar y conserva la formación al confirmar posiciones", () => {
    const party = lobby("normal");
    party.tactical = true;
    expect(party.dungeon).not.toHaveProperty("encounterSeed");
    let rolls = 0;
    function draw(sides: number) {
      if (sides !== 2 ** 32) return 1;
      rolls++;
      return 123456;
    }
    const enter = () =>
      resolve(party, null, { type: "START" }, prototype, draw, 1000);
    const game = enter();
    expect(game.dungeon?.encounterSeed).toBe(123456);
    const { id, x, y } = game.players[0];
    const next = resolve(
      structuredClone(game),
      id,
      { type: "PLAN_MOVE", x, y },
      prototype,
      draw,
      2000,
    );
    expect(rolls).toBe(1);
    expect(next.enemies).toEqual(game.enemies);
    expect(enter().enemies).toEqual(game.enemies);
    const tampered = structuredClone(game);
    tampered.dungeon!.encounterSeed = 1;
    expect(() => validateStage(tampered, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  });

  it("rechaza una tirada inválida sin iniciar ni modificar el lobby", () => {
    const waiting = lobby("normal");
    const before = structuredClone(waiting);
    for (const seed of [0, 1.5, 2 ** 32 + 1, NaN]) {
      expect(() =>
        resolve(waiting, null, { type: "START" }, prototype, () => seed),
      ).toThrow(expect.objectContaining({ code: "INVALID_ROLL" }));
      expect(waiting).toEqual(before);
    }
  });

  it("varía tropas y casillas en cada fase sin mezclar niveles ni mover a los jefes", () => {
    const roster = [
      ["sentinel", "goblin", "goblin-archer", "wisp"],
      ["crystal-guardian", "moon-specter", "abyss-siren", "cursed-willow"],
      ["iron-warden", "ash-miner", "lava-imp", "ember-smith"],
    ];
    const bosses = ["final-boss", "selene", "varkhul"];
    const catalog: Content["enemyVariants"] = prototype.enemyVariants;
    let game = begin("tontin", 6);
    for (let room = 1; room <= 10; room++) {
      const index = game.stage! - 1;
      const positions = new Set<string>();
      const groups = new Set<string>();
      const variants = new Set<string>();
      for (const seed of [1, 91, 123456, 42424242, 2 ** 31, 2 ** 32]) {
        const sample = structuredClone(game);
        prepareDungeonEnemies(sample, prototype, () => seed);
        checkFormation(sample);
        expect(sample.dungeon?.encounterSeed).toBe(seed);
        expect(sample.enemies).toHaveLength(20);
        if (sample.dungeon!.room === 3)
          expect(sample.enemies[0]).toMatchObject({
            id: room === 10 ? "host" : bosses[index],
            x: 6,
            y: 3,
          });
        if (room === 3)
          expect(sample.enemies.slice(0, 4)).toEqual(game.enemies.slice(0, 4));
        const troops = sample.enemies.filter((e) => enemyRole(e) !== "boss");
        expect(
          troops.every((e) => roster[index].includes(e.archetypeId!)),
        ).toBe(true);
        groups.add(troops.map(enemyRole).sort().join());
        positions.add(
          troops
            .map((e) => e.x + ":" + e.y)
            .sort()
            .join(),
        );
        for (const e of troops) {
          const variant = catalog[e.archetypeId!];
          if (e.name.startsWith(variant.name)) {
            variants.add(e.archetypeId!);
            expect({ ...e, name: variant.name }).toMatchObject(variant);
          }
        }
      }
      expect(groups.size).toBeGreaterThan(1);
      expect(positions.size).toBeGreaterThan(1);
      expect(variants).toEqual(new Set(roster[index]));
      if (room === 10) break;
      game = advance(game);
      if (room === 9) game = act(game, { type: "HOST_DUEL" }, null);
    }
  });
});

describe("dificultad y tamaño del grupo", () => {
  it("suma el bono del desafío al mismo ataque directo tras fallar la esquiva", () => {
    function hit(mode: Challenge) {
      const g = begin(mode);
      // Aislar el bono de dificultad de la ayuda de los demás enemigos.
      for (const other of g.enemies.slice(1)) other.hp = 0;
      Object.assign(g.enemies[0], { x: 2, y: 3 });
      Object.assign(g.players[1], { x: 0, y: 1 });
      const pending = end(end(g));
      const resolved = act(
        pending,
        { type: "STOP_WHEEL" },
        "mage",
        pending.wheel!.endsAt,
      );
      const event = resolved.events.find((e) => e.kind === "ENEMY");
      expect(event).toMatchObject({
        actorId: g.enemies[0].id,
        targetId: "mage",
        dice: [20, 1],
      });
      return event!.amount!;
    }
    const normal = hit("normal");
    expect(hit("historia")).toBe(normal - 2);
    expect(hit("dificil")).toBe(normal);
    expect(hit("descabellado")).toBe(normal + 3);
    expect(hit("hardcore")).toBe(normal + 3);
    expect(hit("tontin")).toBe(normal + 5);
  });
  it.each([2, 3, 4, 5, 6])(
    "Historia conserva la formación de %i viajeros y aplica el descuento después del ajuste del grupo",
    (count) => {
      const normal = begin("normal", count);
      const story = begin("historia", count);
      expect(story.enemies.map((e) => e.id)).toEqual(
        normal.enemies.map((e) => e.id),
      );
      expect(story.enemies.map((e) => e.maxHp)).toEqual(
        normal.enemies.map((e) => Math.round(e.maxHp * 0.75)),
      );
      expect(story.dungeon?.difficulty).toEqual(normal.dungeon?.difficulty);
    },
  );
  it.each([2, 3, 4, 5, 6])(
    "con %i héroes no adelanta los refuerzos ni modifica el ajuste del grupo",
    (count) => {
      const base = begin("normal", count);
      const waiting = lobby("tontin", count);
      expect(waiting.enemies).toEqual(lobby("normal", count).enemies);
      validateStage(waiting, prototype);
      expect(waiting.dungeon?.formation).toBeUndefined();
      const extreme = act(waiting, { type: "START" }, null);
      expect(extreme.dungeon?.difficulty).toEqual(base.dungeon?.difficulty);
      expect(extreme.enemies[0].maxHp).toBe(
        Math.round(base.enemies[0].maxHp * 1.5),
      );
      expect(dungeonAttackBonus(extreme, extreme.enemies[0])).toBe(
        dungeonAttackBonus(base, base.enemies[0]) + 5,
      );
    },
  );

  it("al recuperar una sala anterior conserva su refuerzo y cambia de formación recién en la siguiente", () => {
    const legacy = begin("dificil", 3);
    delete legacy.dungeon!.formation;
    delete legacy.dungeon!.encounterSeed;
    legacy.enemies = legacy.enemies.filter((e) => !e.id.startsWith("squad-"));
    expect(legacy.enemies.map((e) => e.id)).toEqual([
      "goblin",
      "goblin-archer",
      "reinforcement-1-1-1",
    ]);
    Object.assign(legacy.enemies[2], { x: 5, y: 4, hp: 4 });
    validateStage(legacy, prototype);
    expect(end(legacy).enemies).toEqual(legacy.enemies);
    const next = advance(legacy);
    expect(next.enemies).toHaveLength(10);
    checkFormation(next);
  });

  it.each([2, 3, 4, 5, 6])(
    "forma tres enemigos por viajero más refuerzos en las nueve salas y el Anfitrión con %i héroes",
    { timeout: 30000 },
    (count) => {
      const modes = [
        "normal",
        "dificil",
        "descabellado",
        "hardcore",
        "tontin",
      ] as const;
      let games = modes.map((mode) => begin(mode, count));
      const size = count * 3;
      for (let room = 1; room <= 10; room++) {
        const [normal, hard, absurd, hardcore] = games;
        expect(hardcore.enemies).toEqual(absurd.enemies);
        expect(hard.enemies.slice(0, size)).toEqual(normal.enemies);
        for (const [index, g] of games.entries()) {
          const mode = modes[index];
          const extra = mode === "normal" ? 0 : mode === "tontin" ? 2 : 1;
          const multiplier = mode === "tontin" ? 1.5 : index >= 2 ? 1.25 : 1;
          const bonus = mode === "tontin" ? 5 : index >= 2 ? 3 : 0;
          expect(g.dungeon?.challenge ?? "normal").toBe(mode);
          expect(g.enemies).toHaveLength(size + extra);
          expect(new Set(g.enemies.map((e) => e.id)).size).toBe(
            g.enemies.length,
          );
          for (const e of g.enemies) {
            const base = normal.enemies.find((other) => other.id === e.id);
            if (base) expect(e.maxHp).toBe(Math.round(base.maxHp * multiplier));
            expect(e.hp).toBe(e.maxHp);
            expect(dungeonAttackBonus(g, e)).toBe(
              dungeonAttackBonus(normal, e) + bonus,
            );
          }
          checkFormation(g);
        }
        if (room === 10) break;
        games = games.map(advance);
        if (room === 9) {
          expect(games.every((g) => g.status === "WON")).toBe(true);
          games = games.map((g) => act(g, { type: "HOST_DUEL" }, null));
          expect(games.every((g) => g.enemies[0].id === "host")).toBe(true);
        }
      }
    },
  );
});

function lost(game: Game) {
  expect(game.status).toBe("LOST");
  expect(game.activePlayerId).toBeNull();
  expect(game.players[0].hp).toBe(0);
  expect(game.players[1].hp).toBeGreaterThan(0);
  expect(game.dungeon?.treasure).toBe(false);
  expect(game.dungeon?.ready).toEqual([]);
  expect(game.wheel).toBeUndefined();
  expect(game.enemySequence).toBeUndefined();
  expect(game.pendingAttack).toBeFalsy();
  expect(game.events.filter((e) => e.kind === "LOST")).toHaveLength(1);
  validateStage(game, prototype);
  expect(() =>
    act(game, { type: "REVIVE", targetId: "mage" }, "warrior"),
  ).toThrow();
  expect(() => act(game, { type: "READY_ROOM" }, "warrior")).toThrow();
}

describe("primera baja en muerte súbita", () => {
  it.each(["hardcore", "tontin"] as const)(
    "detiene %s al envenenarse, pisar una marca o perder el primer esquive",
    (mode) => {
      const poison = begin(mode);
      poison.players[0].hp = 1;
      applyEffect(poison.players[0], "poison", poison.enemies[0].id);
      lost(end(poison));
      const group = begin(mode);
      for (const other of group.enemies.slice(2)) other.hp = 0;
      Object.assign(group.players[1], { x: 0, y: 1 });
      Object.assign(group.enemies[0], { x: 2, y: 3 });
      Object.assign(group.enemies[1], { x: 1, y: 1 });
      group.players[0].hp = 1;
      const marked = end(end(group));
      lost(marked);
      expect(marked.events.some((e) => e.kind === "HAZARD")).toBe(true);
      group.players[0].hp = 3;
      const pending = end(end(group));
      expect(pending.wheel).toMatchObject({
        kind: "dodge",
        playerId: "mage",
        enemyId: group.enemies[0].id,
      });
      const failed = act(
        pending,
        { type: "STOP_WHEEL" },
        "mage",
        pending.wheel!.endsAt,
      );
      lost(failed);
      expect(failed.events.filter((e) => e.kind === "ENEMY")).toHaveLength(1);
    },
  );
  it("prioriza la derrota sobre el tesoro si la maga y el último guardián mueren por reflejo", () => {
    const g = advance(begin("hardcore", 2, 2));
    expect(g.enemies[0].archetypeId).toBe("crystal-guardian");
    g.players[0].hp = 1;
    const result = lastHit(g);
    expect(result.enemies.every((e) => e.hp === 0)).toBe(true);
    lost(result);
    expect(result.roadStop).toBeUndefined();
  });
  it.each(["normal", "dificil", "descabellado"] as const)(
    "permite auxiliar a un caído en %s",
    (mode) => {
      const g = begin(mode);
      Object.assign(g.players[1], { x: 1, y: 2 });
      g.players[0].hp = 1;
      applyEffect(g.players[0], "poison", g.enemies[0].id);
      const fallen = end(g);
      expect(fallen.status).toBe("ACTIVE");
      expect(fallen.players[0].hp).toBe(0);
      const rescued = act(fallen, { type: "REVIVE", targetId: "mage" });
      expect(rescued.players[0].hp).toBeGreaterThan(0);
      Object.assign(fallen.players[1], { x: 2, y: 4 });
      const next = advance(fallen);
      expect(next.dungeon?.room).toBe(2);
      expect(next.players[0].hp).toBe(next.players[0].stats.maxHp);
    },
  );
});
