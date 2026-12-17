import { describe, expect, it } from "vitest";
import type { MoonId } from "@umbral/content";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableSanctuary,
  resolve,
  type Action,
  type Dice,
  type Game,
} from "./index";

function battle(type: MoonId, distance = 3, caster = false) {
  let game = createGame("moon", "ABC234", prototype);
  enableSanctuary(game, prototype);
  game = addPlayer(game, "one", "Ada", caster ? "mage" : "warrior", prototype);
  game = addPlayer(game, "two", "Bea", caster ? "warrior" : "mage", prototype);
  game = addPlayer(game, "three", "Cora", "archer", prototype);
  const enemy = game.enemies.find((e) => e.archetypeId === type)!;
  for (const e of game.enemies) {
    if (e !== enemy && e.archetypeId !== "selene") e.hp = 0;
  }
  Object.assign(enemy, { x: 20 + distance, y: 44, awareness: { facing: "W" } });
  game.players.forEach((p, i) => Object.assign(p, { x: 20 - i, y: 44 }));
  game = resolve(game, null, { type: "START" }, prototype, () => 1);
  return game;
}
const enemyOf = (game: Game, id: MoonId) =>
  game.enemies.find((e) => e.archetypeId === id)!;
const hit: Dice = (s) => (s === 20 ? 20 : 1);
const miss: Dice = (s) => (s === 100 ? 100 : 1);
const end = { type: "END_TURN" } as const;
function act(game: Game, action: Action, dice: Dice = hit) {
  return resolve(game, game.activePlayerId, action, prototype, dice);
}
function phase(game: Game, dice: Dice = hit) {
  return act({ ...game, activePlayerId: "three" }, end, dice);
}
function attack(game: Game, type: MoonId) {
  const pending = act(game, {
    type: "ATTACK",
    ability: "basic",
    targetId: enemyOf(game, type).id,
  });
  return pending.pendingAttack
    ? act(pending, { type: "ROLL_ATTACK_D6" })
    : pending;
}
const secondary = (game: Game) =>
  game.events.filter((e) => e.kind === "STATUS_DAMAGE");

describe("terreno y enemigos del santuario", () => {
  it("el agua bloquea movimiento y atracción, pero deja pasar el canto", () => {
    const game = battle("abyss-siren");
    Object.assign(game.players[0], { x: 18, y: 19 });
    Object.assign(enemyOf(game, "abyss-siren"), { x: 20, y: 19 });
    expect(prototype.sanctuary.map.terrain[19][19]).toBe("0");
    const rolled = act(game, { type: "ROLL_MOVEMENT" });
    expect(() =>
      act(rolled, { type: "MOVE_STEP", direction: "RIGHT" }),
    ).toThrow();
    expect(
      act(rolled, { type: "MOVE_STEP", direction: "DOWN" }).players[0],
    ).toMatchObject({ x: 18, y: 20 });
    const next = phase(game);
    expect(next.players[0]).toMatchObject({ x: 18, y: 19 });
    expect(next.players[0].hp).toBeLessThan(game.players[0].hp);
    expect(next.events.some((e) => e.kind === "PULL")).toBe(false);
  });
  it("el espectro recorre hasta tres pasos y ataca desde una casilla libre", () => {
    const game = battle("moon-specter", 4);
    const next = phase(game);
    expect(enemyOf(next, "moon-specter")).toMatchObject({ x: 21, y: 44 });
    expect(next.players[0].hp).toBe(game.players[0].hp - 19);
    const far = phase(battle("moon-specter", 5));
    expect(enemyOf(far, "moon-specter")).toMatchObject({ x: 22, y: 44 });
    expect(far.events.some((e) => e.kind === "ENEMY")).toBe(false);
  });
  it("el espectro rodea el agua sin aterrizar en una celda bloqueada", () => {
    const game = battle("moon-specter");
    Object.assign(game.players[0], { x: 18, y: 19 });
    Object.assign(enemyOf(game, "moon-specter"), { x: 20, y: 19 });
    const next = phase(game);
    expect(enemyOf(next, "moon-specter")).toMatchObject({ x: 18, y: 20 });
    expect(next.events.filter((e) => e.kind === "ENEMY")).toHaveLength(1);
  });
  it("la sirena desplaza un paso cardinal sin repetirlo al pasar al siguiente héroe", () => {
    const game = battle("abyss-siren");
    const next = phase(game);
    expect(next.players[0]).toMatchObject({ x: 21, y: 44 });
    expect(next.players[0].hp).toBe(game.players[0].hp - 19);
    const restored = act(structuredClone(next), end);
    expect(restored.players[0].x).toBe(21);
    expect(restored.events.filter((e) => e.kind === "PULL")).toHaveLength(1);
  });
  it.each(["abyss-siren", "cursed-willow"] as const)(
    "%s no aplica su efecto al fallar ni al infligir cero",
    (type) => {
      const game = battle(type);
      for (const dice of [miss, () => 1]) {
        const next = phase(game, dice);
        expect(next.players[0]).toEqual(game.players[0]);
        expect(
          next.events.some(
            (e) => e.kind === "PULL" || e.kind === "STATUS_APPLIED",
          ),
        ).toBe(false);
      }
    },
  );
  it("el sauce no avanza ni siquiera si su blanco está fuera de alcance", () => {
    const game = battle("cursed-willow", 4);
    const next = phase(game, () => {
      throw new Error("Ataque fuera de alcance");
    });
    expect(enemyOf(next, "cursed-willow")).toMatchObject({ x: 24, y: 44 });
    expect(next.players[0].effects).toBeUndefined();
  });
  it("las raíces bloquean dados y pasos, permiten una acción y vencen sin borrar el veneno", () => {
    const game = battle("cursed-willow");
    const next = phase(game);
    expect(next.activePlayerId).toBe("one");
    const hero = next.players[0];
    expect(hero.effects).toEqual([
      {
        kind: "root",
        remaining: 1,
        sourceId: enemyOf(next, "cursed-willow").id,
      },
    ]);
    expect(() => act(next, { type: "ROLL_MOVEMENT" })).toThrow(
      expect.objectContaining({ code: "ROOTED" }),
    );
    expect(() =>
      act({ ...next, movementLeft: 2 }, { type: "MOVE_STEP", direction: "UP" }),
    ).toThrow(expect.objectContaining({ code: "ROOTED" }));
    hero.effects!.push({ kind: "poison", remaining: 2, sourceId: "snake" });
    const used = act(next, { type: "USE_ITEM", itemId: hero.potions[0]! });
    expect(used.actionUsed).toBe(true);
    const expired = act(used, end);
    expect(expired.players[0].effects).toEqual([
      { kind: "poison", remaining: 1, sourceId: "snake" },
    ]);
    expect(expired.players[0].hp).toBe(used.players[0].hp - 2);
  });
});

describe("reflejo de cristal", () => {
  it("un contraataque mágico también se refleja una vez sin gastar otra tirada", () => {
    const game = battle("crystal-guardian", 1, true);
    const rolls: number[] = [];
    const next = phase(game, (sides) => {
      rolls.push(sides);
      return 95;
    });
    expect(rolls).toEqual([100]);
    expect(next.events.filter((e) => e.kind === "COUNTER")).toMatchObject([
      { actorId: "one", amount: 7 },
    ]);
    expect(secondary(next)).toMatchObject([{ targetId: "one", amount: 2 }]);
    expect(next.players[0].hp).toBe(game.players[0].hp - 2);
  });
  it("si el reflejo cierra la ronda y la quemadura mata a Selene, declara victoria sin esperar otro comando", () => {
    const game = battle("crystal-guardian", 1);
    game.activePlayerId = "two";
    game.players[1].hp = 1;
    game.players[2].hp = 0;
    const boss = enemyOf(game, "selene");
    boss.hp = 1;
    boss.effects = [{ kind: "burn", remaining: 1, sourceId: "one" }];
    const next = attack(game, "crystal-guardian");
    expect(next.players[1].hp).toBe(0);
    expect(next.players[0].hp).toBeGreaterThan(0);
    expect(enemyOf(next, "selene").hp).toBe(0);
    expect(next.status).toBe("WON");
    expect(next.events.filter((e) => e.kind === "WON")).toHaveLength(1);
  });
  it.each([
    [46, 6],
    [5, 2],
  ] as const)(
    "el guardián con %i PV devuelve un solo reflejo redondeado sobre la vida perdida",
    (hp, reflected) => {
      const game = battle("crystal-guardian", 1, true);
      enemyOf(game, "crystal-guardian").hp = hp;
      const next = attack(game, "crystal-guardian");
      expect(next.players[0].hp).toBe(game.players[0].hp - reflected);
      expect(next.players[0].battleStats?.damageTaken).toBe(reflected);
      expect(secondary(next)).toMatchObject([
        { targetId: "one", amount: reflected },
      ]);
      expect(secondary(act(next, end))).toHaveLength(1);
    },
  );
  it("no devuelve daño físico, daño absorbido ni quemadura", () => {
    const game = battle("crystal-guardian", 1);
    const physical = attack(game, "crystal-guardian");
    expect(secondary(physical)).toEqual([]);
    const magic = battle("crystal-guardian", 1, true);
    const guardian = enemyOf(magic, "crystal-guardian");
    guardian.resistance = 40;
    expect(secondary(attack(magic, "crystal-guardian"))).toEqual([]);
    guardian.effects = [{ kind: "burn", sourceId: "one", remaining: 1 }];
    const burnt = phase(magic, miss);
    expect(secondary(burnt)).toMatchObject([
      { targetId: guardian.id, amount: 3 },
    ]);
    expect(burnt.players[0].hp).toBe(magic.players[0].hp);
  });
  it("la caída del lanzador pasa el turno automáticamente o termina la partida si era el último", () => {
    const game = battle("crystal-guardian", 1, true);
    game.players[0].hp = 1;
    const next = attack(game, "crystal-guardian");
    expect(next.players[0].hp).toBe(0);
    expect(next.activePlayerId).toBe("two");
    expect(next.pendingAttack).toBeNull();
    expect(next.actionUsed).toBe(false);
    game.players[1].hp = game.players[2].hp = 0;
    expect(attack(game, "crystal-guardian").status).toBe("LOST");
  });
});

describe("fases de Selene", () => {
  it.each([true, false])(
    "resuelve en una sola revisión la muerte de Selene y del lanzador por reflejo con aliado vivo %s",
    (allyAlive) => {
      const game = battle("crystal-guardian", 1, true);
      game.players[0].hp = 1;
      game.players[0].resource = prototype.resource.max;
      game.players[2].hp = 0;
      if (!allyAlive) game.players[1].hp = 0;
      const guard = enemyOf(game, "crystal-guardian");
      Object.assign(enemyOf(game, "selene"), { x: 22, y: 44, hp: 1 });
      const pending = act(game, {
        type: "ATTACK",
        targetId: guard.id,
        ability: "ultimate",
      });
      const after = act(pending, { type: "ROLL_ATTACK_D6" });
      expect(enemyOf(after, "selene").hp).toBe(0);
      expect(after.players[0].hp).toBe(0);
      expect(after.status).toBe(allyAlive ? "WON" : "LOST");
      expect(after.activePlayerId).toBeNull();
      expect(
        after.events.filter((e) => e.kind === "WON" || e.kind === "LOST"),
      ).toHaveLength(1);
    },
  );
  it("reconoce en la misma revisión la muerte de Selene por quemadura al terminar la ronda", () => {
    const game = battle("selene");
    const boss = enemyOf(game, "selene");
    boss.hp = 2;
    boss.effects = [{ kind: "burn", remaining: 1, sourceId: "one" }];
    const next = phase(game, () => {
      throw new Error("Selene no debe atacar");
    });
    expect(next.status).toBe("WON");
    expect(next.events.filter((e) => e.kind === "WON")).toHaveLength(1);
    expect(next.players[0].battleStats?.kills).toBe(1);
  });
  it.each([
    [105, 0],
    [104, 1],
    [53, 1],
    [52, 2],
  ] as const)(
    "%i PV causan un eclipse de radio %i sin avanzar ni tirar dados por aliado",
    (hp, radius) => {
      const game = battle("selene");
      enemyOf(game, "selene").hp = hp;
      const rolls: number[] = [];
      const next = phase(game, (sides) => {
        rolls.push(sides);
        return hit(sides);
      });
      expect(rolls).toEqual([100, 20, 6]);
      expect(enemyOf(next, "selene")).toMatchObject({ x: 23, y: 44 });
      expect(next.players.map((p, i) => game.players[i].hp - p.hp)).toEqual([
        19,
        radius >= 1 ? 9 : 0,
        radius === 2 ? 9 : 0,
      ]);
      expect(secondary(next)).toHaveLength(radius);
      expect(secondary(next).every((e) => e.amount === 9)).toBe(true);
      expect(act(next, end).players.map((p) => p.hp)).toEqual(
        next.players.map((p) => p.hp),
      );
    },
  );
  it("el área no atraviesa un obelisco, ni aplica daño si falla el ataque", () => {
    const game = battle("selene");
    enemyOf(game, "selene").hp = 50;
    Object.assign(game.players[0], { x: 18, y: 43 });
    Object.assign(game.players[1], { x: 16, y: 43 });
    Object.assign(enemyOf(game, "selene"), { x: 21, y: 43 });
    expect(game.map.walls).toContainEqual({ x: 17, y: 43 });
    expect(phase(game).players[1].hp).toBe(game.players[1].hp);
    expect(secondary(phase(game, miss))).toEqual([]);
  });
  it("vencer a Selene cierra la campaña aun si quedan enemigos y no admite repetir la acción", () => {
    const game = battle("selene", 1);
    enemyOf(game, "selene").hp = 1;
    enemyOf(game, "moon-specter").hp = 10;
    const next = attack(game, "selene");
    expect(next.status).toBe("WON");
    expect(next.players[0].battleStats?.kills).toBe(1);
    expect(next.events.filter((e) => e.kind === "WON")).toHaveLength(1);
    expect(() => act(next, end)).toThrow();
  });
});
