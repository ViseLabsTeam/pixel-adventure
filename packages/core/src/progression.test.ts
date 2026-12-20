import { describe, expect, it } from "vitest";
import { levelThresholds, talentTrees } from "@umbral/content";
import { talentBonus, validProgress } from "./progression";
import { prototype, spawnEnemy, statsAtLevel } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  progressView,
  resolve,
  type ClassId,
  type Game,
  type Dice,
  type Ability,
} from "./index";

const hit: Dice = (sides) => (sides === 20 ? 20 : 1);
const noDice: Dice = () => {
  throw new Error("Se intentó tirar dados");
};
function setup(hero: ClassId = "warrior") {
  let game = createGame("xp", "ABC234", prototype);
  game = addPlayer(game, "one", "Ada", hero, prototype);
  game = addPlayer(
    game,
    "two",
    "Bea",
    hero === "mage" ? "archer" : "mage",
    prototype,
  );
  const { x, y } = game.players[0];
  game.enemies = [{ ...spawnEnemy("goblin", x + 1, y, "foe"), hp: 1 }];
  game.map.walls = [];
  game.chests = [];
  return resolve(game, null, { type: "START" }, prototype, noDice);
}
function aim(game: Game, ability: Ability = "basic") {
  return resolve(
    game,
    "one",
    { type: "ATTACK", ability, targetId: game.enemies[0].id },
    prototype,
    hit,
  );
}
function finish(game: Game) {
  return resolve(game, "one", { type: "ROLL_ATTACK_D6" }, prototype, hit);
}
function end(game: Game, dice: Dice = noDice) {
  return resolve(
    game,
    game.activePlayerId,
    { type: "END_TURN" },
    prototype,
    dice,
  );
}
function learn(game: Game, talentId: string, actor = "one") {
  return resolve(
    game,
    actor,
    { type: "LEARN_TALENT", talentId },
    prototype,
    noDice,
  );
}
function ranked(hero: ClassId = "warrior", level = 6) {
  const game = setup(hero);
  const player = game.players[0];
  player.progress = { xp: levelThresholds[level - 1], talents: [] };
  player.stats = statsAtLevel(hero, level);
  player.hp = player.stats.maxHp;
  return game;
}
const earned = (game: Game) => game.players.map((p) => p.progress?.xp);
const awards = (game: Game) =>
  game.events.filter((e) => e.kind === "XP_GAINED");

function branch(game: Game, index: number, count = 3) {
  const nodes = talentTrees[game.players[0].classId][index].nodes.slice(
    0,
    count,
  );
  return nodes.reduce<Game>((state, node) => learn(state, node.id), game);
}
function damages(game: Game, ability: Ability) {
  const first =
    ability === "ultimate" && game.players[0].classId === "paladin"
      ? resolve(game, "one", { type: "CAST_PALADIN", ability }, prototype, hit)
      : aim(game, ability);
  return finish(first)
    .events.filter((e) => e.kind === "ATTACK")
    .map((e) => e.amount!);
}

describe("aprendizaje de talentos", () => {
  it("gasta solo un punto aun después de usar la acción y conserva el turno y las heridas", () => {
    const game = ranked("paladin", 2);
    game.actionUsed = true;
    game.phase = "ACTION";
    game.players[0].hp -= 13;
    const before = structuredClone(game);
    const next = learn(game, "vigor-sagrado");
    expect(game).toEqual(before);
    expect(next).toMatchObject({
      activePlayerId: "one",
      phase: "ACTION",
      actionUsed: true,
      round: game.round,
      movementLeft: game.movementLeft,
    });
    expect(next.players[0]).toMatchObject({
      progress: { xp: 50, talents: ["vigor-sagrado"] },
      hp: game.players[0].hp + 10,
      stats: { maxHp: game.players[0].stats.maxHp + 10 },
      resource: game.players[0].resource,
    });
    expect(next.players[1]).toEqual(game.players[1]);
    expect(next.events.filter((e) => e.kind === "TALENT_LEARNED")).toHaveLength(
      1,
    );
    expect(() => learn(next, "escudo-ferrado")).toThrow(
      expect.objectContaining({ code: "NO_TALENT_POINTS" }),
    );
  });
  it("dos ramas de cuatro nodos por clase comparten cinco puntos y conservan las combinaciones previas", () => {
    for (const hero of Object.keys(talentTrees) as ClassId[]) {
      const tree = talentTrees[hero];
      expect(tree).toHaveLength(2);
      expect(tree.map((b) => b.nodes.length)).toEqual([4, 4]);
      const game = branch(ranked(hero), 0);
      const second = tree[1].nodes;
      expect(() => learn(game, second[1].id)).toThrow(
        expect.objectContaining({ code: "TALENT_LOCKED" }),
      );
      const full = learn(learn(game, second[0].id), second[1].id);
      expect(full.players[0].progress?.talents).toHaveLength(5);
      expect(validProgress(full.players[0], prototype)).toBe(true);
      expect(() => learn(full, tree[0].nodes[3].id)).toThrow(
        expect.objectContaining({ code: "NO_TALENT_POINTS" }),
      );
      expect(() => learn(full, second[2].id)).toThrow(
        expect.objectContaining({ code: "NO_TALENT_POINTS" }),
      );
    }
  });
  it("rechaza actor ajeno, caído y D6 pendiente sin modificar el estado", () => {
    const game = ranked();
    const before = structuredClone(game);
    expect(() => learn(game, "temple", "two")).toThrow(
      expect.objectContaining({ code: "NOT_YOUR_TURN" }),
    );
    expect(() => learn(aim(game), "temple")).toThrow(
      expect.objectContaining({ code: "ATTACK_PENDING" }),
    );
    expect(game).toEqual(before);
    game.players[0].hp = 0;
    expect(() => learn(game, "temple")).toThrow(
      expect.objectContaining({ code: "PLAYER_DEAD" }),
    );
  });
  it("no aprende talentos inexistentes, de otra clase, repetidos ni fuera de orden", () => {
    const game = learn(ranked(), "temple");
    for (const talent of ["vigor-sagrado", "__proto__", "desconocido"])
      expect(() => learn(game, talent)).toThrow(
        expect.objectContaining({ code: "INVALID_TALENT" }),
      );
    expect(() => learn(game, "temple")).toThrow(
      expect.objectContaining({ code: "TALENT_LEARNED" }),
    );
    expect(() => learn(game, "magma")).toThrow(
      expect.objectContaining({ code: "TALENT_LOCKED" }),
    );
    expect(game.players[0].progress).toEqual({ xp: 500, talents: ["temple"] });
  });
});

describe("especializaciones de nivel 5", () => {
  for (const hero of Object.keys(talentTrees) as ClassId[]) {
    for (const [index, { nodes }] of talentTrees[hero].entries()) {
      const final = nodes[3];
      it(
        hero +
          " · " +
          final.name +
          " requiere la tercera elección y aplica su bono al cumplir la condición",
        () => {
          const start = ranked(hero, 5);
          expect(() => learn(start, final.id)).toThrow(
            expect.objectContaining({ code: "TALENT_LOCKED" }),
          );
          const previous = branch(start, index);
          const learned = learn(previous, final.id);
          const before = previous.players[0];
          const after = learned.players[0];
          expect(progressView(after, prototype).points).toBe(0);
          expect(
            validProgress(JSON.parse(JSON.stringify(after)), prototype),
          ).toBe(true);
          expect(() => learn(learned, final.id)).toThrow(
            expect.objectContaining({ code: "TALENT_LEARNED" }),
          );
          const change = () =>
            talentBonus(after, prototype, final.effect) -
            talentBonus(before, prototype, final.effect);
          expect(change()).toBe(
            ["wounded", "protected"].includes(final.condition)
              ? 0
              : final.value,
          );
          after.hp = Math.floor(after.stats.maxHp / 2);
          after.consecratedBuff = {
            percent: 75,
            sourcePlayerId: after.id,
            appliedRound: 1,
          };
          expect(change()).toBe(
            final.condition === "healthy" ? 0 : final.value,
          );
          const forged = structuredClone(after);
          forged.progress!.talents.splice(2, 1);
          expect(validProgress(forged, prototype)).toBe(false);
        },
      );
    }
  }
  it("el guerrero herido conserva Filo afilado y gana Berserker una vez al resolver", () => {
    const g = branch(ranked("warrior", 5), 0);
    g.players[0].hp = Math.floor(g.players[0].stats.maxHp / 2);
    g.enemies[0].hp = g.enemies[0].maxHp = 300;
    expect(damages(learn(g, "berserker"), "basic")).toEqual([
      damages(g, "basic")[0] + 6,
    ]);
  });
});

describe("efectos de los talentos", () => {
  it.each([
    ["warrior", 0, "basic", 2],
    ["warrior", 0, "special", 6],
    ["paladin", 1, "basic", 2],
    ["paladin", 1, "ultimate", 5],
    ["mage", 0, "basic", 2],
    ["mage", 0, "special", 4],
    ["archer", 0, "basic", 2],
    ["archer", 0, "special", 6],
  ] as const)(
    "%s rama %i suma una sola vez al daño de %s",
    (hero, index, ability, bonus) => {
      const game = ranked(hero, 4);
      game.enemies[0].hp = game.enemies[0].maxHp = 300;
      game.players[0].resource = prototype.resource.max;
      const [base] = damages(game, ability);
      expect(damages(branch(game, index), ability)).toEqual([base + bonus]);
    },
  );
  it("suma el filo antes de la defensa y de multiplicar por marca", () => {
    const game = learn(ranked("warrior", 2), "filo-afilado");
    Object.assign(game.enemies[0], { defense: 21, hp: 50, maxHp: 50 });
    game.enemies[0].effects = [{ kind: "mark", remaining: 2, sourceId: "two" }];
    expect(damages(game, "basic")).toEqual([2]);
  });
  it.each([
    ["paladin", 1, 4],
    ["warrior", 0, 4],
    ["archer", 1, 5],
  ] as const)(
    "%s mejora la respuesta de su rama %i sin sumar el bono del ataque básico",
    (hero, index, bonus) => {
      const game = ranked(hero, 4);
      const foe = game.enemies[0];
      foe.hp = foe.maxHp = 200;
      foe.accuracy = 4;
      const counter = (g: Game) =>
        end(end(g), () => 90).events.find((e) => e.kind === "COUNTER")!.amount!;
      expect(counter(branch(game, index))).toBe(counter(game) + bonus);
    },
  );
  it.each([
    ["warrior", 1, 8, 2, 0, 0],
    ["paladin", 0, 10, 0, 2, 0],
    ["mage", 1, 6, 0, 0, 1],
    ["archer", 1, 0, 2, 0, 1],
  ] as const)(
    "%s conserva el crecimiento y las bonificaciones de la rama %i tras subir de nivel",
    (hero, index, hp, defense, resistance, dodge) => {
      const game = branch(ranked(hero, 4), index);
      game.players[0].progress!.xp = 325;
      game.players[0].hp -= 4;
      const next = finish(aim(game));
      const base = statsAtLevel(hero, 5);
      expect(next.players[0].stats).toMatchObject({
        maxHp: base.maxHp + hp,
        defense: base.defense + defense,
        resistance: base.resistance + resistance,
        dodge: base.dodge + dodge,
      });
      expect(next.players[0].hp).toBe(base.maxHp + hp - 4);
      expect(next.players[0].progress?.talents).toEqual(
        game.players[0].progress?.talents,
      );
    },
  );
  it.each([
    ["mage", [0, 2, 4, 6]],
    ["archer", [0, 5, 5, 5]],
  ] as const)(
    "%s aplica el bono solo en los impactos secundarios de la ulti",
    (hero, bonuses) => {
      const game = ranked(hero, 4);
      game.players[0].resource = prototype.resource.max;
      const foe = game.enemies[0];
      foe.hp = foe.maxHp = 200;
      game.players[1].x -= 6;
      for (let i = 1; i <= 3; i++)
        game.enemies.push({ ...foe, id: "extra-" + i, x: foe.x + i });
      const base = damages(game, "ultimate");
      const boosted = damages(
        branch(game, hero === "mage" ? 1 : 0),
        "ultimate",
      );
      expect(boosted.map((amount, index) => amount - base[index])).toEqual(
        bonuses,
      );
    },
  );
  it("el catalizador se suma al daño de Ascua solo al provocar reacción", () => {
    const game = ranked("mage", 4);
    const foe = game.enemies[0];
    foe.hp = foe.maxHp = 200;
    foe.effects = [{ kind: "freeze", remaining: 1, sourceId: "one" }];
    const [base] = damages(learn(game, "ascua"), "basic");
    expect(damages(branch(game, 0), "basic")).toEqual([base + 4]);
  });
  it("Magma aumenta el daño de entrada en la fisura sin aplicar un segundo pulso", () => {
    const game = branch(ranked("warrior", 4), 1);
    const foe = game.enemies[0];
    game.players[1].x -= 6;
    game.fissure = {
      cells: [{ x: foe.x, y: foe.y }],
      remaining: 2,
      sourceId: "one",
    };
    foe.x++;
    foe.hp = foe.maxHp = 20;
    const next = end(end(game), () => 100);
    expect(next.enemies[0].hp).toBe(14);
    expect(next.players[0].battleStats?.damageDealt).toBe(6);
  });
  it("Consuelo respeta el máximo de vida de cada personaje protegido", () => {
    const game = branch(ranked("paladin", 4), 0);
    const [one, two] = game.players;
    one.hp -= 10;
    two.hp -= 2;
    two.x = one.x;
    two.y = one.y + 1;
    const next = resolve(
      game,
      "one",
      { type: "CAST_PALADIN", ability: "special" },
      prototype,
      noDice,
    );
    expect(next.players.map((p) => p.hp)).toEqual([
      one.hp + 6,
      two.stats.maxHp,
    ]);
  });
});

describe("experiencia compartida", () => {
  it("cada umbral desbloquea exactamente un punto y deja intacta la experiencia acumulada", () => {
    for (const [index, xp] of levelThresholds.entries()) {
      if (index === 0) continue;
      const game = ranked("warrior", index);
      game.players[0].progress!.xp = xp - 25;
      const next = finish(aim(game));
      expect(progressView(next.players[0], prototype)).toEqual({
        xp,
        level: index + 1,
        points: index,
        talents: [],
      });
      expect(next.players[0].stats).toEqual(statsAtLevel("warrior", index + 1));
    }
  });
  it("al alcanzar todo el grupo el máximo mantiene las bajas sin anunciar premios que nadie recibe", () => {
    const game = ranked();
    const ally = game.players[1];
    ally.progress = { xp: 500, talents: [] };
    ally.stats = statsAtLevel(ally.classId, 6);
    const next = finish(aim(game));
    expect(next.players[0].battleStats?.kills).toBe(1);
    expect(earned(next)).toEqual([500, 500]);
    expect(awards(next)).toHaveLength(0);
    expect(next.events.some((e) => e.kind === "LEVEL_UP")).toBe(false);
  });
  it("inicia en nivel 1 sin talentos y no concede experiencia por un ataque no letal", () => {
    expect(levelThresholds).toEqual([0, 50, 125, 225, 350, 500]);
    const game = setup();
    for (const p of game.players)
      expect(p.progress).toEqual({ xp: 0, talents: [] });
    game.enemies[0].hp = game.enemies[0].maxHp = 100;
    const next = finish(aim(game));
    expect(earned(next)).toEqual([0, 0]);
    expect(awards(next)).toEqual([]);
  });
  it.each([
    ["goblin", 25],
    ["snake", 25],
    ["wisp", 25],
    ["sentinel", 50],
    ["final-boss", 100],
  ] as const)(
    "premia una sola vez la baja de %s y mantiene las heridas de cada héroe vivo",
    (species, xp) => {
      const game = setup();
      const { x, y } = game.enemies[0];
      game.enemies[0] = {
        ...(species === "final-boss"
          ? { ...prototype.finalBoss, x, y }
          : spawnEnemy(species, x, y, "instance-1")),
        hp: 1,
      };
      for (const p of game.players) p.hp -= 3;
      const before = structuredClone(game);
      const aimed = aim(game);
      expect(earned(aimed)).toEqual([0, 0]);
      const next = finish(aimed);
      expect(game).toEqual(before);
      expect(earned(next)).toEqual([xp, xp]);
      expect(awards(next)).toHaveLength(1);
      const level = xp >= 50 ? 2 : 1;
      expect(next.events.filter((e) => e.kind === "LEVEL_UP")).toHaveLength(
        level === 2 ? 2 : 0,
      );
      for (const player of next.players) {
        expect(player.stats).toEqual(statsAtLevel(player.classId, level));
        expect(player.hp).toBe(player.stats.maxHp - 3);
      }
      const again = end(end(next));
      expect(earned(again)).toEqual([xp, xp]);
      expect(awards(again)).toHaveLength(1);
    },
  );
  it("suma las bajas simultáneas en un único premio y no revive al subir de nivel", () => {
    const game = setup();
    game.players[0].resource = prototype.resource.max;
    game.players[1].hp = 0;
    const { x, y } = game.enemies[0];
    game.enemies.push(
      { ...spawnEnemy("sentinel", x + 1, y), hp: 1 },
      { ...prototype.finalBoss, x: x + 2, y, hp: 1 },
    );
    const next = finish(aim(game, "ultimate"));
    expect(next.players[0].battleStats?.kills).toBe(3);
    expect(earned(next)).toEqual([175, 175]);
    expect(awards(next)).toHaveLength(1);
    expect(next.players[1].hp).toBe(0);
    for (const p of next.players)
      expect(p.stats).toEqual(statsAtLevel(p.classId, 3));
    expect(next.events.filter((e) => e.kind === "LEVEL_UP")).toHaveLength(2);
  });
  it("otorga experiencia a partidas antiguas por bajas de quemadura y de contraataque en la misma fase", () => {
    const game = setup();
    for (const p of game.players) delete p.progress;
    const first = game.enemies[0];
    first.effects = [{ kind: "burn", remaining: 1, sourceId: "two" }];
    game.enemies.push({
      ...spawnEnemy("goblin", first.x - 1, first.y + 1, "second"),
      accuracy: 4,
      hp: 1,
      maxHp: 1,
    });
    const next = end(end(game), () => 90);
    expect(next.events.some((e) => e.kind === "COUNTER")).toBe(true);
    expect(next.players.map((p) => p.battleStats?.kills)).toEqual([1, 1]);
    expect(earned(next)).toEqual([50, 50]);
    expect(awards(next)).toHaveLength(1);
  });
  it("premia un pilar una sola vez y no da experiencia por invocar al jefe", () => {
    const game = setup();
    const pillars = game.interactables.filter((item) => item.kind === "pillar");
    const pillar = pillars[0];
    for (const other of pillars.slice(1)) other.used = true;
    Object.assign(pillar, { x: game.players[0].x, y: game.players[0].y + 1 });
    const activate = (g: Game) =>
      resolve(
        g,
        "one",
        { type: "INTERACT", targetId: pillar.id },
        prototype,
        noDice,
      );
    const next = activate(game);
    expect(next.enemies.some((e) => e.id === prototype.finalBoss.id)).toBe(
      true,
    );
    expect(earned(next)).toEqual([25, 25]);
    expect(awards(next)).toHaveLength(1);
    next.actionUsed = false;
    expect(() => activate(next)).toThrow();
    expect(earned(next)).toEqual([25, 25]);
  });
  it("respeta el límite individual de experiencia al repartir un premio", () => {
    const game = ranked("warrior", 5);
    game.players[0].progress!.xp = 490;
    const next = finish(aim(game));
    expect(earned(next)).toEqual([500, 25]);
    expect(next.players[0].stats).toEqual(statsAtLevel("warrior", 6));
    expect(next.events.filter((e) => e.kind === "LEVEL_UP")).toHaveLength(1);
  });
});
