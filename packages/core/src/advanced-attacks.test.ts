import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  resolve,
  ultimatePreview,
  passiveState,
  type Ability,
  type ClassId,
  type Game,
  type Content,
  type Enemy,
  type Dice,
} from "./index";

const content: Content = {
  ...prototype,
  map: {
    minX: 0,
    minY: 0,
    width: 14,
    height: 12,
    terrain: Array(12).fill("11111111111111"),
    walls: [],
    spawns: [
      { x: 3, y: 5 },
      { x: 0, y: 0 },
    ],
  },
  enemies: [],
  chests: [],
  interactables: [],
  zones: [],
};

function foe(id: string, x: number, y = 5, hp = 200): Enemy {
  return {
    ...prototype.enemies[0],
    id,
    archetypeId: "goblin",
    x,
    y,
    hp,
    maxHp: 200,
    defense: 0,
    resistance: 0,
    range: 1,
    movement: 1,
  };
}
function setup(hero: ClassId, ...enemies: Enemy[]) {
  let game = createGame("advanced", "ABC234", content);
  game = addPlayer(game, "hero", "Ada", hero, content);
  game = addPlayer(game, "ally", "Bea", "paladin", content);
  game.enemies = enemies;
  game = resolve(game, null, { type: "START" }, content, () => 1);
  game.players[0].resource = content.resource.max;
  game.players[0].stats.damageMultiplier = 1;
  return game;
}
const hit: Dice = (sides) => (sides === 20 ? 20 : 1);
const miss: Dice = (sides) => (sides === 100 ? 100 : 1);
function aim(game: Game, ability: Ability = "ultimate", dice: Dice = hit) {
  return resolve(
    game,
    "hero",
    { type: "ATTACK", targetId: "target", ability },
    content,
    dice,
  );
}
function finish(game: Game, dice: Dice = hit) {
  return resolve(game, "hero", { type: "ROLL_ATTACK_D6" }, content, dice);
}
function round(game: Game) {
  const ally = resolve(game, "hero", { type: "END_TURN" }, content, miss);
  return resolve(ally, "ally", { type: "END_TURN" }, content, miss);
}
function preview(game: Game) {
  return ultimatePreview(
    game,
    game.players[0],
    game.enemies.find((e) => e.id === "target")!,
  );
}
const attacks = (game: Game) => game.events.filter((e) => e.kind === "ATTACK");

describe("druida y bardo", () => {
  it("la espina cura 4 al más herido y no excede su vida", () => {
    const game = setup("druid", foe("target", 5));
    expect(passiveState(game, game.players[0])).toEqual({
      kind: "druid",
      targetId: null,
    });
    game.players[0].hp -= 9;
    game.players[1].hp -= 10;
    expect(passiveState(game, game.players[0])).toEqual({
      kind: "druid",
      targetId: "ally",
    });
    const healed = finish(aim(game, "basic"));
    expect(healed.players[1].hp).toBe(game.players[1].hp + 4);
    expect(healed.players[0].hp).toBe(game.players[0].hp);
    game.players[0].hp = game.players[0].stats.maxHp - 2;
    game.players[1].hp = game.players[1].stats.maxHp - 2;
    const tie = finish(aim(game, "basic"));
    expect(tie.players[0].hp).toBe(game.players[0].stats.maxHp);
    expect(tie.events.filter((e) => e.kind === "HEAL")).toMatchObject([
      { actorId: "hero", targetId: "hero", amount: 2 },
    ]);
  });
  it("las raíces impiden moverse una activación sin impedir el ataque", () => {
    const game = setup("druid", foe("target", 5));
    const rooted = finish(aim(game, "special"));
    expect(rooted.enemies[0].effects).toEqual([
      { kind: "root", sourceId: "hero", remaining: 1 },
    ]);
    const first = round(rooted);
    expect(first.enemies[0].x).toBe(5);
    expect(first.enemies[0].effects).toBeUndefined();
    expect(round(first).enemies[0].x).toBe(4);
    const close = setup("druid", foe("target", 4));
    expect(
      round(finish(aim(close, "special"))).events.some(
        (e) => e.kind === "MISS",
      ),
    ).toBe(true);
  });
  it("Florecer eterno daña a un solo blanco y cura a los vivos incluso al matarlo", () => {
    const game = setup("druid", foe("target", 5, 5, 1), foe("other", 6));
    game.players[0].hp = 1;
    game.players[1].hp -= 6;
    const rolled = aim(game);
    expect(rolled.pendingAttack?.targetIds).toEqual(["target"]);
    const healed = finish(rolled);
    expect(healed.enemies.map((e) => e.hp)).toEqual([0, 200]);
    expect(healed.players.map((p) => p.hp)).toEqual([
      13,
      game.players[1].stats.maxHp,
    ]);
    game.players[1].hp = 0;
    game.players[0].progress = {
      xp: prototype.progression.levelThresholds[3],
      talents: ["corteza", "resina", "primavera"],
    };
    expect(finish(aim(game)).players.map((p) => p.hp)).toEqual([18, 0]);
  });
  it("la nota y el himno inspiran al aliado y respetan el máximo", () => {
    const game = setup("bard", foe("target", 5));
    game.players[1].resource = 180;
    expect(passiveState(game, game.players[0])).toEqual({
      kind: "bard",
      targetId: "ally",
    });
    expect(finish(aim(game, "basic")).players[1].resource).toBe(205);
    const inspired = finish(aim(game, "special"));
    expect(inspired.players.map((p) => p.resource)).toEqual([200, 255]);
    expect(inspired.events.filter((e) => e.kind === "RESOURCE")).toMatchObject([
      { actorId: "hero", targetId: "ally", amount: 75 },
    ]);
    game.players[0].progress = {
      xp: prototype.progression.levelThresholds[3],
      talents: ["gira", "compas", "bis"],
    };
    expect(finish(aim(game, "special")).players[1].resource).toBe(280);
    game.players[1].resource = 295;
    const capped = finish(aim(game, "special"));
    expect(capped.players[1].resource).toBe(300);
    expect(passiveState(capped, capped.players[0])).toEqual({
      kind: "bard",
      targetId: null,
    });
  });
  it("el acorde conserva la duración y el origen de Superconducción", () => {
    const game = setup("bard", foe("target", 5));
    game.enemies[0].effects = [
      { kind: "stun", remaining: 2, sourceId: "ally" },
    ];
    const thunder = finish(aim(game));
    expect(thunder.enemies[0].hp).toBeLessThan(game.enemies[0].hp);
    expect(thunder.enemies[0].effects).toEqual([
      { kind: "stun", remaining: 2, sourceId: "ally" },
    ]);
  });
  it("el acorde comparte los dados y aturde solo el área despejada", () => {
    const game = setup(
      "bard",
      foe("target", 5),
      foe("adjacent", 6, 4),
      foe("far", 7),
      foe("dead", 6, 5, 0),
    );
    expect(preview(game).targetIds).toEqual(["target", "adjacent"]);
    const pending = aim(game);
    const thunder = finish(pending);
    expect(attacks(thunder).map((e) => e.targetId)).toEqual([
      "target",
      "adjacent",
    ]);
    expect(thunder.enemies.map((e) => e.effects?.[0]?.kind)).toEqual([
      "stun",
      "stun",
      undefined,
      undefined,
    ]);
    pending.pendingAttack!.targetIds!.push("far");
    expect(() => finish(pending)).toThrow();
    game.map.walls.push({ x: 6, y: 4 });
    expect(preview(game).targetIds).toEqual(["target"]);
  });
  it.each(["druid", "bard"] as const)(
    "sin daño no se activa el apoyo de %s",
    (hero) => {
      const game = setup(hero, foe("target", 5));
      game.enemies[0].resistance = 999;
      game.players[1].hp = 1;
      game.players[1].resource = 1;
      for (const ability of ["basic", "special", "ultimate"] as const) {
        const noDamage = finish(aim(game, ability));
        expect(noDamage.players[1]).toEqual(game.players[1]);
        expect(noDamage.enemies[0].effects).toBeUndefined();
        expect(aim(game, ability, miss).players[1]).toEqual(game.players[1]);
      }
    },
  );
});

describe("ultis dirigidas", () => {
  it.each([
    ["target", "target"],
    ["target", "missing"],
    ["target", "dead"],
    ["near", "target"],
  ])(
    "rechaza destinos inconsistentes %s y %s antes de tirar el D6",
    (first, second) => {
      const game = setup(
        "mage",
        foe("target", 5),
        foe("near", 4),
        foe("dead", 6, 5, 0),
      );
      const pending = aim(game);
      pending.pendingAttack!.targetIds = [first, second];
      const snapshot = structuredClone(pending);
      let rolls = 0;
      expect(() => finish(pending, () => ++rolls)).toThrow();
      expect(rolls).toBe(0);
      expect(pending).toEqual(snapshot);
    },
  );
  it.each(["warrior", "mage", "archer"] as const)(
    "%s conserva su básico de un solo objetivo, sin trayectoria ni estados de ulti",
    (hero) => {
      const game = setup(hero, foe("target", 4), foe("near", 5));
      const after = finish(aim(game, "basic"));
      expect(after.enemies[0].hp).toBe(hero === "archer" ? 176 : 180);
      expect(after.enemies[0].effects ?? []).toEqual([]);
      expect(after.enemies[1]).toEqual(game.enemies[1]);
      expect(attacks(after)).toHaveLength(1);
      expect(after.fissure).toBeUndefined();
    },
  );
  it.each(["warrior", "mage", "archer"] as const)(
    "%s fija destinos y recorrido al tirar D20 y resuelve todos con un solo D6",
    (hero) => {
      const game = setup(hero, foe("target", 5), foe("near", 4));
      const snapshot = structuredClone(game);
      const plan = preview(game);
      expect(plan.valid).toBe(true);
      expect(plan.targetIds).toHaveLength(2);
      const rolls: number[] = [];
      const dice: Dice = (sides) => {
        rolls.push(sides);
        return hit(sides);
      };
      const pending = aim(game, "ultimate", dice);
      expect(pending.pendingAttack).toMatchObject({
        d20: 20,
        targetIds: plan.targetIds,
        path: plan.cells,
      });
      expect(pending.players[0].resource).toBe(0);
      expect(pending.enemies).toEqual(snapshot.enemies);
      expect(game).toEqual(snapshot);
      const restored = structuredClone(pending);
      const after = finish(restored, dice);
      expect(rolls).toEqual([100, 20, 6]);
      expect(attacks(after).map((e) => e.targetId)).toEqual(plan.targetIds);
      expect(after.pendingAttack).toBeNull();
      expect(restored).toEqual(pending);
      expect(() => finish(after, dice)).toThrow();
      expect(rolls).toEqual([100, 20, 6]);
    },
  );
  it.each(["warrior", "mage", "archer"] as const)(
    "%s al fallar consume el recurso sin daño, estados ni fisura",
    (hero) => {
      const game = setup(hero, foe("target", 5), foe("near", 4));
      const failed = aim(game, "ultimate", miss);
      expect(failed.enemies).toEqual(game.enemies);
      expect(failed.pendingAttack).toBeNull();
      expect(failed.fissure).toBeUndefined();
      expect(failed.players[0].resource).toBe(0);
      expect(failed.actionUsed).toBe(true);
      expect(attacks(failed)).toHaveLength(0);
    },
  );
  it.each([
    ["warrior", 4, 6],
    ["warrior", 9, 5],
    ["mage", 5, 6],
    ["archer", 9, 6],
  ] as const)(
    "rechaza antes de tirar la ulti de %s hacia (%i,%i)",
    (hero, x, y) => {
      const game = setup(hero, foe("target", x, y));
      expect(preview(game).valid).toBe(false);
      let rolls = 0;
      expect(() => aim(game, "ultimate", () => ++rolls)).toThrow();
      expect(rolls).toBe(0);
      expect(game.actionUsed).toBe(false);
    },
  );
  it.each(["warrior", "mage", "archer"] as const)(
    "%s no puede lanzar a través de un muro",
    (hero) => {
      const game = setup(hero, foe("target", 5));
      game.map.walls.push({ x: 4, y: 5 });
      expect(preview(game).valid).toBe(false);
      expect(() => aim(game)).toThrow();
    },
  );
});

describe("guerrero", () => {
  it("la trayectoria cardinal termina en el borde y deja intacto al aliado", () => {
    const game = setup("warrior", foe("target", 3, 11));
    Object.assign(game.players[0], { x: 3, y: 9 });
    Object.assign(game.players[1], { x: 3, y: 10 });
    const next = finish(aim(game));
    expect(next.fissure?.cells).toEqual([
      { x: 3, y: 10 },
      { x: 3, y: 11 },
    ]);
    expect(next.players[1]).toEqual(game.players[1]);
  });
  it("la fisura se extiende hasta el primer muro, sin quemar fuera del eje", () => {
    const game = setup(
      "warrior",
      foe("target", 4),
      foe("along", 6),
      foe("behind", 8),
      foe("off", 5, 4),
    );
    game.map.walls.push({ x: 7, y: 5 });
    const next = finish(aim(game));
    expect(next.fissure).toEqual({
      sourceId: "hero",
      remaining: 2,
      cells: [4, 5, 6].map((x) => ({ x, y: 5 })),
    });
    expect(next.enemies.map((e) => e.hp)).toEqual([150, 150, 200, 200]);
    expect(
      next.enemies
        .filter((e) => e.effects?.some((effect) => effect.kind === "burn"))
        .map((e) => e.id),
    ).toEqual(["target", "along"]);
  });
  it("una fisura de cinco casillas cobra un solo pulso por enemigo y fase, luego desaparece", () => {
    const game = setup(
      "warrior",
      foe("target", 4, 5, 1),
      {
        ...foe("runner", 9),
        movement: 3,
      },
      {
        ...foe("late", 12),
        movement: 3,
      },
    );
    const next = finish(aim(game));
    expect(next.fissure?.cells).toEqual(
      [4, 5, 6, 7, 8].map((x) => ({ x, y: 5 })),
    );
    const first = round(structuredClone(next));
    expect(first.enemies[1]).toMatchObject({ x: 6, y: 5, hp: 197 });
    expect(first.enemies[2]).toMatchObject({ x: 9, y: 5, hp: 200 });
    expect(first.fissure?.remaining).toBe(1);
    const second = round(first);
    expect(second.enemies[1]).toMatchObject({ x: 4, y: 5, hp: 197 });
    expect(second.enemies[2]).toMatchObject({ x: 6, y: 5, hp: 197 });
    expect(second.fissure).toBeUndefined();
    expect(second.players[0].battleStats).toMatchObject({
      kills: 1,
      damageDealt: 7,
    });
  });
  it("una baja al entrar corta el movimiento y acredita solo la vida restante", () => {
    const game = setup("warrior", foe("target", 4, 5, 1), {
      ...foe("runner", 9, 5, 2),
      movement: 3,
    });
    const next = round(finish(aim(game)));
    expect(next.enemies[1]).toMatchObject({ x: 8, y: 5, hp: 0 });
    expect(next.players[0].battleStats).toMatchObject({
      kills: 2,
      damageDealt: 3,
    });
  });
});

describe("mago", () => {
  it("al restaurar el D20 no cambia el desempate aunque se reordene la lista de enemigos", () => {
    const game = setup(
      "mage",
      foe("target", 5),
      foe("first", 6),
      foe("second", 4),
    );
    const saved = structuredClone(aim(game));
    saved.enemies.reverse();
    const next = finish(saved);
    expect(attacks(next).map((e) => [e.targetId, e.amount])).toEqual([
      ["target", 50],
      ["first", 42],
      ["second", 36],
    ]);
  });
  it("el hielo fallido o absorbido no ralentiza vecinos", () => {
    const game = setup("mage", foe("target", 5), foe("other", 6));
    expect(aim(game, "special", miss).enemies).toEqual(game.enemies);
    game.enemies[0].resistance = 100;
    expect(finish(aim(game, "special")).enemies).toEqual(game.enemies);
  });
  it("el especial congela al blanco y ralentiza a los ocho vecinos vivos durante una fase", () => {
    const neighbors = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        if (dx || dy) neighbors.push(foe(`near-${dx}-${dy}`, 5 + dx, 5 + dy));
    const game = setup("mage", foe("target", 5), ...neighbors, foe("far", 7));
    const next = finish(aim(game, "special"));
    expect(next.enemies[0].effects).toEqual([
      { kind: "freeze", sourceId: "hero", remaining: 1 },
    ]);
    for (const neighbor of next.enemies.slice(1, 9)) {
      expect(neighbor.effects).toEqual([
        { kind: "slow", sourceId: "hero", remaining: 1 },
      ]);
      expect(neighbor.hp).toBe(200);
    }
    expect(next.enemies[9].effects ?? []).toEqual([]);
    const expired = round(next);
    for (const neighbor of expired.enemies.slice(1, 9)) {
      expect(neighbor.effects ?? []).toEqual([]);
      expect(neighbor).toMatchObject({
        x: next.enemies.find((e) => e.id === neighbor.id)!.x,
        y: next.enemies.find((e) => e.id === neighbor.id)!.y,
      });
    }
  });
  it("ralentizar resta un paso sin inmovilizar a un enemigo rápido y excluye caídos", () => {
    const game = setup(
      "mage",
      foe("target", 5),
      { ...foe("fast", 6, 6), movement: 2 },
      foe("dead", 5, 4, 0),
    );
    const frozen = finish(aim(game, "special"));
    expect(frozen.enemies[2].effects ?? []).toEqual([]);
    const moved = round(frozen).enemies[1];
    expect(Math.abs(moved.x - 6) + Math.abs(moved.y - 6)).toBe(1);
  });
  it("los rayos saltan al más próximo con pérdida acumulativa y reacción por blanco, hasta cuatro", () => {
    const game = setup(
      "mage",
      foe("target", 5),
      foe("third", 8),
      foe("second", 6),
      foe("fourth", 10),
      foe("fifth", 11),
    );
    game.enemies[1].effects = [
      { kind: "frost", remaining: 1, sourceId: "hero" },
    ];
    const next = finish(aim(game));
    expect(attacks(next).map((e) => [e.targetId, e.amount])).toEqual([
      ["target", 50],
      ["second", 42],
      ["third", 36],
      ["fourth", 30],
    ]);
    expect(next.enemies[1].effects).toEqual([
      { kind: "stun", remaining: 2, sourceId: "hero" },
    ]);
    expect(next.enemies[4]).toEqual(game.enemies[4]);
    expect(next.players[0].battleStats?.damageDealt).toBe(158);
  });
  it("desempata por orden guardado y no salta a través de muros, caídos o distancias mayores a dos", () => {
    const game = setup("mage", foe("target", 5), foe("z", 6), foe("a", 4));
    expect(preview(game).targetIds.slice(0, 2)).toEqual(["target", "z"]);
    game.enemies = [
      foe("target", 5),
      foe("blocked", 7),
      foe("dead", 5, 6, 0),
      foe("far", 5, 8),
    ];
    game.map.walls.push({ x: 6, y: 5 });
    expect(preview(game).targetIds).toEqual(["target"]);
  });
});

describe("arquera", () => {
  it("el triple disparo sobre un enemigo de un PV acredita una sola baja y un punto de daño", () => {
    const game = setup("archer", foe("target", 4, 5, 1), foe("other", 5));
    const after = finish(aim(game, "special"));
    expect(attacks(after)).toHaveLength(1);
    expect(after.enemies[0].hp).toBe(0);
    expect(after.players[0].battleStats).toMatchObject({
      damageDealt: 1,
      kills: 1,
    });
    expect(after.enemies[1]).toEqual(game.enemies[1]);
  });
  it("la diagonal de tres por tres incluye a quien está antes del blanco y excluye a quien queda fuera de línea", () => {
    const game = setup(
      "archer",
      foe("target", 6, 8),
      foe("on", 4, 6),
      foe("off", 4, 7),
    );
    expect(preview(game).cells).toEqual([
      { x: 4, y: 6 },
      { x: 5, y: 7 },
      { x: 6, y: 8 },
    ]);
    expect(finish(aim(game)).enemies.map((e) => e.hp)).toEqual([140, 140, 200]);
  });
  it.each([
    [false, 29],
    [true, 37],
  ] as const)(
    "el triple disparo aplica la defensa una vez y reparte el total con marca previa %s",
    (marked, amount) => {
      const game = setup("archer", { ...foe("target", 4), defense: 7 });
      if (marked)
        game.enemies[0].effects = [
          { kind: "mark", remaining: 1, sourceId: "hero" },
        ];
      const after = finish(aim(game, "special"));
      expect(attacks(after)).toHaveLength(1);
      const event = attacks(after)[0];
      expect(event.amount).toBe(amount);
      expect(event.hits).toHaveLength(3);
      const parts = event.hits!;
      expect(parts.reduce((sum, n) => sum + n, 0)).toBe(amount);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      expect(after.enemies[0].hp).toBe(200 - amount);
      expect(after.enemies[0].effects).toEqual([
        { kind: "mark", remaining: 2, sourceId: "hero" },
      ]);
    },
  );
  it("atraviesa a seis pasos, usa media armadura hacia abajo y acredita las bajas sin exceso", () => {
    const game = setup(
      "archer",
      { ...foe("target", 9), defense: 7 },
      foe("before", 4, 5, 1),
      foe("other", 8, 4),
      foe("middle", 6, 5, 2),
    );
    const next = finish(aim(game));
    expect(next.enemies.map((e) => e.hp)).toEqual([143, 0, 200, 0]);
    expect(next.enemies[0].effects).toEqual([
      { kind: "bleed", remaining: 2, sourceId: "hero" },
    ]);
    expect(next.players[0].battleStats).toMatchObject({
      damageDealt: 60,
      kills: 2,
    });
  });
});
