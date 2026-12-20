import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import { enemyRole, labEnemies } from "@umbral/core";
import {
  commandSchema,
  labViewSchema,
  type BattleOrder,
  type LabConfig,
  type LabRolls,
  type LabView,
} from "@umbral/protocol";
import { createLabService, labCatalog } from "../src/application/combat-lab";

const duel: LabConfig = {
  stage: 1,
  room: 1,
  challenge: "normal",
  seed: 732,
  traps: false,
  heroes: [{ classId: "warrior", x: 2, y: 3, hpPercent: 100, resource: 300 }],
  enemies: [{ kind: "goblin", x: 3, y: 3, hpPercent: 100, light: false }],
};
const rolls: LabRolls = { attack: "hit", defense: "take", d20: 10, d6: 3 };
const basic: BattleOrder = {
  kind: "attack",
  ability: "basic",
  targetId: "goblin",
};
function hold(v: LabView) {
  return {
    type: "position",
    revision: v.revision,
    commands: v.heroes
      .filter((h) => h.hp)
      .map(({ id, x, y }) => ({ playerId: id, x, y })),
  };
}
function strike(
  v: LabView,
  override: Partial<LabRolls> = {},
  order: BattleOrder = basic,
) {
  return {
    type: "attack",
    revision: v.revision,
    rolls: { ...rolls, ...override },
    commands: v.heroes
      .filter((h) => h.hp)
      .map((h) => ({ playerId: h.id, order })),
  };
}
function open(config: LabConfig = duel) {
  const service = createLabService();
  const initial = service({ type: "start", config });
  const run = (input: unknown) => service(input, initial.token);
  return { initial, run, attack: run(hold(initial)) };
}
const code = (value: string) => expect.objectContaining({ code: value });

it("un golpe espectral queda atribuido al Nigromante y no se duplica al repetir la orden", () => {
  const { attack, run } = open({
    ...duel,
    heroes: [{ ...duel.heroes[0], classId: "necromancer" }],
    enemies: [
      { ...duel.enemies[0], hpPercent: 1 },
      { ...duel.enemies[0], kind: "sentinel", x: 5 },
    ],
  });
  const cmd = strike(
    attack,
    { defense: "dodge" },
    { kind: "attack", ability: "special", targetId: attack.enemies[0].id },
  );
  const v = run(cmd);
  expect(v.enemies[0].bound).toEqual({
    sourceId: attack.heroes[0].id,
    rounds: 2,
  });
  expect(v.damage.filter((d) => d.kind === "Golpe espectral")).toMatchObject([
    { actorId: attack.heroes[0].id, targetId: v.enemies[1].id, amount: 4 },
  ]);
  expect(() => run(cmd)).toThrow(code("STALE"));
});

it("la serpiente usa el rol de pícaro tanto en el catálogo como en combate", () => {
  const snake = labEnemies(prototype).find((enemy) => enemy.id === "snake")!;
  expect(labCatalog().enemies.find((e) => e.kind === "snake")?.role).toBe(
    "rogue",
  );
  expect(enemyRole(snake)).toBe("rogue");
});

it("expone los nueve mapas y permite mezclar y repetir enemigos de todos los niveles", () => {
  const catalog = labCatalog();
  expect(new Set(catalog.maps.map((m) => m.stage + "-" + m.room)).size).toBe(9);
  const kinds = catalog.enemies.map((e) => e.kind);
  expect(new Set(kinds).size).toBe(kinds.length);
  expect(kinds).toEqual(
    expect.arrayContaining([
      "goblin",
      "goblin-archer",
      "wisp",
      "sentinel",
      "snake",
      "final-boss",
      "moon-specter",
      "abyss-siren",
      "cursed-willow",
      "crystal-guardian",
      "selene",
      "lava-imp",
      "ash-miner",
      "iron-warden",
      "ember-smith",
      "host",
      "varkhul",
    ]),
  );
  const actors = [
    "warrior",
    "paladin",
    "mage",
    "archer",
    "druid",
    "bard",
  ] as const;
  const heroes = actors.map((classId, y) => ({
    ...duel.heroes[0],
    x: 1,
    y,
    classId,
  }));
  const enemies = [...kinds, "goblin"].map((kind, i) => ({
    ...duel.enemies[0],
    kind,
    x: 5 + Math.floor(i / 7),
    y: i % 7,
  }));
  const { initial, run, attack } = open({ ...duel, heroes, enemies });
  expect(initial.heroes.map((h) => h.id)).toEqual(actors);
  expect(new Set(initial.enemies.map((e) => e.id)).size).toBe(enemies.length);
  expect(initial.enemies.map((e) => e.kind)).toEqual(
    enemies.map((e) => e.kind),
  );
  expect(
    run(strike(attack, { defense: "dodge" }, { kind: "pass" })),
  ).toMatchObject({ step: "position", round: 2 });
});

it.each([1, 2, 3, 4, 5, 6])(
  "resuelve una etapa con %i héroes y conserva la formación",
  (count) => {
    const classes = [
      "warrior",
      "paladin",
      "archer",
      "mage",
      "bard",
      "druid",
    ] as const;
    const heroes = classes
      .slice(0, count)
      .map((classId, y) => ({ ...duel.heroes[0], classId, x: 1, y }));
    const { initial, attack } = open({ ...duel, heroes, traps: true });
    expect(attack.step).toBe("attack");
    expect(
      attack.heroes.map(({ classId, x, y }) => ({ classId, x, y })),
    ).toEqual(heroes.map(({ classId, x, y }) => ({ classId, x, y })));
    expect(initial).not.toHaveProperty("traps");
    expect(initial).not.toHaveProperty("plan");
    expect(attack.sprung).toEqual([]);
  },
);

it("reconcilia las dos tiradas con la vida realmente descontada y la defensa del blanco", () => {
  const { run, attack } = open();
  const next = run(strike(attack));
  expect(next.step).toBe("position");
  expect(next.round).toBe(2);
  for (const [source, destination, oldUnit, newUnit] of [
    ["warrior", "goblin", attack.enemies[0], next.enemies[0]],
    ["goblin", "warrior", attack.heroes[0], next.heroes[0]],
  ] as const) {
    const hits = next.damage.filter(
      (d) => d.actorId === source && d.targetId === destination,
    );
    let hp = oldUnit.hp;
    for (const hit of hits) {
      expect(hit.before).toBe(hp);
      hp -= hit.amount;
      expect(hit.after).toBe(hp);
    }
    expect(hp).toBe(newUnit.hp);
    const attack = hits.find((d) => d.d20 !== undefined);
    expect(attack).toMatchObject({
      d20: 10,
      d6: 3,
      defense: oldUnit.defense,
    });
    expect(attack!.amount).toBeGreaterThan(0);
  }
});
it("muestra la diferencia entre crítico y vida efectiva al ganar contra un rival a 1 PV", () => {
  const { run, attack } = open({
    ...duel,
    enemies: [{ ...duel.enemies[0], hpPercent: 1 }],
  });
  const won = run(strike(attack, { d20: 20, d6: 6 }));
  expect(won.step).toBe("won");
  expect(won.damage[0]).toMatchObject({
    critical: true,
    before: 1,
    after: 0,
    d20: 20,
    d6: 6,
  });
  expect(won.damage[0].amount).toBeGreaterThan(1);
  expect(() => run(hold(won))).toThrow(code("WRONG_PHASE"));
  const back = run({ type: "back", revision: won.revision });
  expect(back.enemies[0].hp).toBe(1);
  expect(back.step).toBe("attack");
});
it("puede forzar fallo y derrota o retroceder a la misma elección y esquivar", () => {
  const { run, attack } = open({
    ...duel,
    heroes: [{ ...duel.heroes[0], hpPercent: 10 }],
  });
  const lost = run(strike(attack, { attack: "miss", d20: 20, d6: 6 }));
  expect(lost.step).toBe("lost");
  expect(lost.damage[0]).toMatchObject({ actorId: "warrior", amount: 0 });
  const back = run({ type: "back", revision: lost.revision });
  const safe = run(strike(back, { attack: "miss", defense: "dodge" }));
  // La marca de área se resuelve incluso si esquivamos el ataque directo.
  expect(safe.heroes[0].hp).toBe(attack.heroes[0].hp - 2);
  expect(safe.enemies[0].hp).toBe(attack.enemies[0].hp);
  expect(safe.step).toBe("position");
});
it("rebobina el azar y no deja que cambien las tiradas por reenvío", () => {
  const { run, attack } = open();
  const random = { d20: 0, d6: 0 };
  const request = strike(attack, random);
  const first = run(request);
  expect(() => run(request)).toThrow(code("STALE"));
  const back = run({ type: "back", revision: first.revision });
  expect(back.canBack).toBe(false);
  expect(() => run({ type: "back", revision: back.revision })).toThrow(
    code("WRONG_PHASE"),
  );
  const second = run(strike(back, random));
  expect(second).toEqual({ ...first, revision: second.revision });
  const other = open();
  const replay = other.run(strike(other.attack, random));
  expect(replay).toEqual({ ...first, token: replay.token });
});

it("aplica la trampa de destino solo si está habilitada y se puede deshacer el paso", () => {
  const service = createLabService();
  // Con la semilla 1 la primera trampa ocupa C1.
  const goal = { x: 2, y: 0 };
  for (const traps of [false, true]) {
    const initial = service({
      type: "start",
      config: { ...duel, seed: 1, traps },
    });
    const response = service(
      { ...hold(initial), commands: [{ playerId: "warrior", ...goal }] },
      initial.token,
    );
    expect(response.sprung).toEqual(traps ? [goal] : []);
    expect(response.damage).toHaveLength(traps ? 1 : 0);
    if (traps) {
      expect(response.damage[0]).toMatchObject({
        kind: "Trampa",
        targetId: "warrior",
        before: initial.heroes[0].hp,
        after: response.heroes[0].hp,
      });
      expect(response.heroes[0].hp).toBeLessThan(initial.heroes[0].hp);
    } else expect(response.heroes[0].hp).toBe(initial.heroes[0].hp);
    const back = service(
      { type: "back", revision: response.revision },
      initial.token,
    );
    expect(back).toEqual({ ...initial, revision: back.revision });
  }
});

it("registra el contraataque cuando el enemigo entra en alcance", () => {
  const { attack, run } = open();
  const next = run(strike(attack, { defense: "counter" }, { kind: "pass" }));
  const counter = next.damage.find((hit) => hit.kind === "Contraataque");
  expect(counter).toMatchObject({
    actorId: "warrior",
    targetId: "goblin",
    before: attack.enemies[0].hp,
    after: next.enemies[0].hp,
  });
  expect(counter!.amount).toBeGreaterThan(0);
});
it("descarta toda la tanda si la última orden es inválida", () => {
  const heroes = [
    duel.heroes[0],
    { ...duel.heroes[0], classId: "mage" as const, y: 2 },
  ];
  const { run, attack } = open({ ...duel, heroes });
  const request = strike(attack);
  const first = request.commands[0];
  expect(() => run({ ...request, commands: [first, first] })).toThrow(
    code("INVALID_ORDERS"),
  );
  expect(() =>
    run({
      ...request,
      commands: [
        first,
        { playerId: "mage", order: { ...basic, targetId: "otro" } },
      ],
    }),
  ).toThrow(code("INVALID_TARGET"));
  expect(() => run({ ...request, rolls: { ...rolls, d6: 7 } })).toThrow(
    code("INVALID_INPUT"),
  );
  const result = run({
    ...request,
    commands: [first, { playerId: "mage", order: { kind: "pass" } }],
  });
  expect(result.damage.filter((d) => d.actorId === "warrior")).toHaveLength(1);
  expect(result.revision).toBe(attack.revision + 1);
});
it("rechaza configuraciones inválidas sin reemplazar el duelo vigente", () => {
  const service = createLabService();
  const start = { type: "start", config: duel };
  const initial = service(start);
  const e = duel.enemies[0];
  for (const config of [
    { seed: 0 },
    { seed: 1000000 },
    { heroes: [] },
    { enemies: [] },
    { heroes: [...duel.heroes, { ...duel.heroes[0], y: 1 }] },
    { heroes: [{ ...duel.heroes[0], resource: 301 }] },
    { enemies: [{ ...e, x: 4, y: 0 }] },
    { enemies: [{ ...e, x: 2 }] },
    { enemies: [{ ...e, kind: "inventado" }] },
    { enemies: [{ ...e, hpPercent: 0 }] },
    {
      enemies: Array.from({ length: 19 }, (_, i) => ({
        ...e,
        x: 5 + Math.floor(i / 7),
        y: i % 7,
      })),
    },
    { campaignId: "ajena" },
  ])
    expect(() =>
      service({ ...start, config: { ...duel, ...config } }, initial.token),
    ).toThrow();
  expect(
    commandSchema.safeParse({
      commandId: "e734f39f-4113-41b5-832e-2ca7cd04ed2a",
      expectedRevision: 0,
      action: hold(initial),
    }).success,
  ).toBe(false);
  expect(service(hold(initial), initial.token).step).toBe("attack");
});
it("mantiene el estado aislado detrás de su token, con vencimiento por inactividad", () => {
  const service = createLabService();
  const initial = service({ type: "start", config: duel }, undefined, 0);
  const holdHere = hold(initial);
  for (const token of [undefined, "desconocido"])
    expect(() => service(holdHere, token, 1)).toThrow(code("UNAUTHORIZED"));
  expect(labViewSchema.safeParse(initial).success).toBe(true);
  const challenge = service(holdHere, initial.token, 29 * 60_000);
  expect(() => service(strike(challenge), initial.token, 59 * 60_000)).toThrow(
    code("UNAUTHORIZED"),
  );
});
it("limita las sesiones en memoria y mantiene activa la recién utilizada", () => {
  const service = createLabService();
  const start = { type: "start", config: duel };
  const first = service(start),
    second = service(start);
  for (let i = 2; i < 96; i++) service(start);
  const latest = service(hold(first), first.token);
  service(start);
  expect(() => service(hold(second), second.token)).toThrow(
    code("UNAUTHORIZED"),
  );
  expect(service(strike(latest), latest.token).revision).toBe(2);
});
