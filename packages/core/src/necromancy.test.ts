import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  createLab,
  runLab,
  passiveState,
  ultimatePreview,
  validateCombat,
  resolve,
  validParty,
  type Game,
  type LabCommands,
  type BattleOrder,
  type Action,
} from "./index";
import { raiseTarget } from "./elites";
import { bindSpirits, spiritPhase } from "./necromancy";

const caster = "necromancer",
  dice = () => 1;
const enemy = (kind: string, x: number, y: number, hpPercent = 100) => ({
  kind,
  x,
  y,
  hpPercent,
  light: false,
});
function arena(
  enemies = [enemy("goblin", 2, 3, 1), enemy("final-boss", 3, 3)],
) {
  return createLab(
    {
      stage: 1,
      room: 1,
      challenge: "normal",
      traps: false,
      heroes: [{ classId: caster, x: 1, y: 3, hpPercent: 60, resource: 300 }],
      enemies,
    },
    prototype,
    dice,
  );
}
function advance(
  g: Game,
  commands: LabCommands,
  attack: "hit" | "miss" = "hit",
) {
  return runLab(
    g,
    commands,
    { attack, defense: "dodge", d20: 18, d6: 4 },
    prototype,
    dice,
  );
}
function round(g: Game, order: BattleOrder, attack?: "hit" | "miss") {
  const { x, y } = g.players[0];
  const pos = advance(g, [{ playerId: caster, x, y }]);
  return advance(pos, [{ playerId: caster, order }], attack);
}
const special = {
  kind: "attack",
  ability: "special",
  targetId: "goblin",
} as const;
const pass = { kind: "pass" } as const;
const link = (rounds: number) => ({ sourceId: caster, rounds });

it("alza al caído del propio especial, ataca tres veces y cobra un único diezmo", () => {
  const g = arena();
  const first = round(g, special);
  expect(g.enemies[0].bound).toBeUndefined();
  expect(first.enemies[0]).toMatchObject({ hp: 0, bound: link(2) });
  expect(first.events.find((e) => e.kind === "BIND_SPIRIT")).toMatchObject({
    actorId: caster,
    targetId: "goblin",
    amount: 3,
    path: [{ x: 2, y: 3 }],
  });
  expect(first.events.find((e) => e.kind === "SPIRIT_STRIKE")).toMatchObject({
    actorId: caster,
    targetId: "final-boss",
    amount: 4,
    path: [
      { x: 2, y: 3 },
      { x: 3, y: 3 },
    ],
  });
  expect(
    first.labDamage?.find((r) => r.kind === "Golpe espectral"),
  ).toMatchObject({ actorId: caster, amount: 4 });
  expect(first.players[0].battleStats).toMatchObject({
    damageDealt: 5,
    kills: 1,
    healing: 0,
  });
  expect(passiveState(first, first.players[0])).toEqual({
    kind: caster,
    spirits: 1,
  });
  const second = round(JSON.parse(JSON.stringify(first)), pass);
  expect(second.enemies[0].bound).toEqual(link(1));
  const third = round(second, pass);
  expect(third.enemies[0].bound).toEqual(link(0));
  expect(third.players[0].battleStats).toMatchObject({
    damageDealt: 13,
    kills: 1,
    healing: 2,
  });
  expect(third.events.filter((e) => e.kind === "SPIRIT_TITHE")).toHaveLength(1);
  expect(passiveState(third, third.players[0])).toEqual({
    kind: caster,
    spirits: 0,
  });
  const fourth = round(third, pass);
  expect(
    fourth.events.filter((e) => e.kind.startsWith("SPIRIT_")),
  ).toHaveLength(0);
});

it("un fallo consume recurso sin levantar restos y el básico tampoco los usa", () => {
  const g = arena();
  g.enemies[0].hp = 0;
  for (const [ability, roll] of [
    ["special", "miss"],
    ["basic", "hit"],
  ] as const) {
    const result = round(
      g,
      { ...special, targetId: "final-boss", ability },
      roll,
    );
    expect(result.enemies[0].bound).toBeUndefined();
    if (roll === "miss")
      expect(result.players[0].resource).toBe(
        300 - prototype.resource.specialCost,
      );
  }
});

it("la Legión combina un golpe en cruz con los espíritus disponibles, sin jefes ni repetidos", () => {
  const g = arena([
    enemy("goblin", 2, 3, 1),
    enemy("goblin-archer", 2, 2, 1),
    enemy("goblin", 3, 2),
    enemy("final-boss", 8, 5),
    enemy("goblin", 7, 6),
    enemy("goblin", 8, 6),
  ]);
  for (const e of g.enemies.slice(3)) e.hp = 0;
  g.enemies[4].bound = link(0);
  g.enemies[5].elite = "berserker";
  const area = ultimatePreview(g, g.players[0], g.enemies[0]);
  expect(area.targetIds).toEqual(["goblin", "goblin-archer"]);
  const result = round(g, { ...special, ability: "ultimate" });
  expect(
    result.events
      .filter((e) => e.kind === "BIND_SPIRIT")
      .map((e) => e.targetId),
  ).toEqual(["goblin", "goblin-archer", g.enemies[5].id]);
  expect(result.events.filter((e) => e.kind === "SPIRIT_STRIKE")).toHaveLength(
    3,
  );
  expect(result.players[0].battleStats?.healing).toBe(6);
  expect(result.enemies[2].hp).toBe(g.enemies[2].hp - 12);
  expect(result.enemies[3].bound).toBeUndefined();
});

it("el especial elige el cadáver libre más cercano y el élite no se lo puede llevar ni al expirar", () => {
  const g = arena([
    enemy("goblin", 7, 6),
    enemy("goblin", 3, 2),
    enemy("goblin", 3, 3),
  ]);
  const [far, near, elite] = g.enemies;
  far.hp = near.hp = 0;
  elite.elite = "necromancer";
  bindSpirits(g, g.players[0], elite, "special");
  expect(near.bound).toEqual(link(3));
  expect(raiseTarget(g, elite)).toBe(far);
  near.bound = link(0);
  bindSpirits(g, g.players[0], elite, "ultimate");
  expect(near.bound).toEqual(link(0));
  expect(far.bound).toEqual(link(1));
  expect(raiseTarget(g, elite)).toBeUndefined();
});

it("el golpe espectral letal respeta el daño real, la victoria y el cambio de sala", () => {
  const result = round(
    arena([enemy("goblin", 2, 3, 1), enemy("goblin-archer", 7, 3, 1)]),
    special,
  );
  expect(result.status).toBe("WON");
  expect(result.players[0].battleStats).toMatchObject({
    damageDealt: 2,
    kills: 2,
  });
  expect(result.enemies.every((e) => !e.bound)).toBe(true);
  expect(result.events.find((e) => e.kind === "SPIRIT_STRIKE")?.amount).toBe(1);
});

it("la muerte del invocador no se revierte ni permite dañar", () => {
  const g = arena();
  g.players[0].hp = 0;
  g.enemies[0].hp = 0;
  g.enemies[0].bound = link(1);
  spiritPhase(g, prototype);
  expect(g.enemies[0].bound).toEqual(link(0));
  expect(g.players[0].hp).toBe(0);
  expect(g.events).toHaveLength(0);
});

it("reanudar una esquiva con vínculo activo no repite el ataque de un espíritu", () => {
  const step = (g: Game, id: string | null, action: Action) =>
    resolve(g, id, action, prototype, dice, g.wheel?.startsAt ?? 1000);
  const g = arena();
  g.enemies[0].hp = 0;
  g.enemies[0].bound = link(3);
  const pos = step(g, caster, { type: "PLAN_MOVE", x: 1, y: 3 });
  const orders = step(pos, caster, { type: "PLAN_ATTACK", order: pass });
  const opened = step(orders, null, { type: "ADVANCE_PLAN" });
  expect(opened.wheel?.kind).toBe("dodge");
  const closed = step(JSON.parse(JSON.stringify(opened)), caster, {
    type: "STOP_WHEEL",
  });
  expect(closed.enemies[0].bound).toEqual(link(2));
  expect(closed.events.filter((e) => e.kind === "SPIRIT_STRIKE")).toHaveLength(
    1,
  );
});

it.each([
  [0, 4, 4],
  [1, 5, 2],
] as const)(
  "la rama %i del Nigromante cambia la ofrenda o el golpe una sola vez",
  (index, hit, heal) => {
    const game = arena();
    const caster = game.players[0];
    caster.progress = {
      xp: 350,
      talents: prototype.progression.talentTrees.necromancer[index].nodes.map(
        (n) => n.id,
      ),
    };
    const [corpse, boss] = game.enemies;
    corpse.hp = 0;
    corpse.bound = link(1);
    const initial = { hp: caster.hp, boss: boss.hp };
    spiritPhase(game, prototype);
    spiritPhase(game, prototype);
    expect(caster.hp).toBe(initial.hp + heal);
    expect(boss.hp).toBe(initial.boss - hit);
  },
);

it("rechaza reanimaciones imposibles, vínculos alterados y un segundo Nigromante", () => {
  const g = arena();
  const hero = g.players[0];
  expect(validParty([hero, { ...hero, id: "otro", slot: 1 }])).toBe(false);
  const [corpse, boss] = g.enemies;
  const invalid = () =>
    expect(() => validateCombat(g, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  corpse.bound = link(1);
  invalid();
  corpse.hp = 0;
  for (const rounds of [-1, 0.5, 4]) {
    corpse.bound = link(rounds);
    invalid();
  }
  corpse.bound = { sourceId: "otro", rounds: 1 };
  invalid();
  delete corpse.bound;
  boss.hp = 0;
  boss.bound = link(1);
  invalid();
});
