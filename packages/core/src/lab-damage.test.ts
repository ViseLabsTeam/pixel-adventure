import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  createLab,
  enableDungeon,
  resolve,
  runLab,
  type Action,
  type Game,
} from "./index";
import { damagePlayer } from "./combat";
import { applyEffect } from "./status-effects";

it("el laboratorio atribuye el golpe, el reflejo y la quemadura sin arrastrarlos a la próxima etapa", () => {
  const dice = () => 1;
  const options = { attack: "hit", defense: "dodge", d20: 8, d6: 3 } as const;
  const g = createLab(
    {
      heroes: [{ classId: "mage", x: 1, y: 3, resource: 100, hpPercent: 100 }],
      enemies: [
        { kind: "crystal-guardian", x: 2, y: 3, hpPercent: 100, light: false },
      ],
      room: 1,
      stage: 2,
      challenge: "normal",
      traps: false,
    },
    prototype,
    dice,
  );
  applyEffect(g.enemies[0], "burn", "mage");
  const stay = [{ playerId: "mage", x: 1, y: 3 }];
  const ready = runLab(g, stay, options, prototype, dice);
  const next = runLab(
    ready,
    [
      {
        playerId: "mage",
        order: {
          kind: "attack",
          ability: "basic",
          targetId: "crystal-guardian",
        },
      },
    ],
    options,
    prototype,
    dice,
  );
  const [hit, reflection] = next.labDamage!;
  expect(hit).toMatchObject({
    actorId: "mage",
    targetId: "crystal-guardian",
    d20: 8,
    d6: 3,
  });
  expect(reflection).toMatchObject({
    actorId: "crystal-guardian",
    targetId: "mage",
    kind: "Reflejo de cristal",
    amount: Math.ceil((hit.before - hit.after) / 4),
  });
  expect(next.labDamage).toContainEqual(
    expect.objectContaining({ actorId: "mage", kind: "Quemadura", amount: 6 }),
  );
  expect(ready.labDamage).toEqual([]);
  expect(runLab(next, stay, options, prototype, dice).labDamage).toEqual([]);
});

function play(game: Game, action: Action, now = 1000) {
  return resolve(
    game,
    game.activePlayerId,
    action,
    prototype,
    (sides) => (sides === 20 ? 13 : sides === 6 ? 6 : 1),
    now,
  );
}
function setup(hero: "archer" | "bard" = "archer") {
  let g = createGame("report", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g = addPlayer(g, "a", "Ada", hero, prototype);
  g = addPlayer(g, "b", "Bruno", "paladin", prototype);
  g = play(g, { type: "START" });
  g.players[0].resource = prototype.resource.max;
  Object.assign(g.players[1], { x: 8, y: 6 });
  for (const e of g.enemies.slice(1)) e.hp = 0;
  Object.assign(g.enemies[0], { x: 2, y: 3, hp: 100, maxHp: 100 });
  return g;
}
const stop = (g: Game, hit: boolean) =>
  play(g, { type: "STOP_WHEEL" }, hit ? g.wheel!.startsAt : g.wheel!.endsAt);

it("el informe de la salva no triplica la tirada ni el daño y conserva la partida original", () => {
  const initial = setup();
  initial.enemies[0].hp = 2;
  const fire = (g: Game) =>
    play(g, { type: "ATTACK", targetId: g.enemies[0].id, ability: "special" });
  const normal = stop(fire(initial), true);
  expect(normal).not.toHaveProperty("labDamage");
  const wheel = fire({ ...initial, labDamage: [] });
  const { labDamage, ...rest } = stop(wheel, true);
  expect(rest).toEqual(normal);
  expect(labDamage).toHaveLength(1);
  expect(labDamage![0]).toMatchObject({
    actorId: "a",
    targetId: initial.enemies[0].id,
    before: 2,
    after: 0,
    amount: normal.events.find((e) => e.kind === "ATTACK")!.amount,
    d20: 13,
    d6: 6,
    critical: true,
    ability: "special",
    chance: wheel.wheel!.chance,
    note: expect.stringContaining("Flechas"),
  });
  expect(labDamage![0].amount).toBeGreaterThan(2);
  expect(stop(wheel, false).labDamage).toMatchObject([
    { kind: "Fallo", before: 2, after: 2, amount: 0, d20: 13, d6: 6 },
  ]);
});

it("separa el daño de área y el golpe, identifica el escudo y registra el esquive", () => {
  const initial = setup("bard");
  initial.activePlayerId = "b";
  initial.players[0].comboShield = 4;
  const wheel = play({ ...initial, labDamage: [] }, { type: "END_TURN" });
  const hit = stop(wheel, false);
  expect(hit.labDamage).toMatchObject([
    { kind: "Marca de área", targetId: "a", amount: 2, absorbed: 2 },
    {
      actorId: initial.enemies[0].id,
      targetId: "a",
      d20: 13,
      d6: 6,
      critical: true,
      absorbed: 2,
      chance: wheel.wheel!.chance,
    },
  ]);
  expect(stop(wheel, true).labDamage!.at(-1)).toMatchObject({
    kind: "Esquiva",
    targetId: "a",
    amount: 0,
  });
});

it("el escudo y el exceso de daño letal se distinguen en el mismo impacto", () => {
  const g = setup();
  g.labDamage = [];
  const p = g.players[0];
  p.hp = 3;
  p.comboShield = 5;
  expect(damagePlayer(p, 12, g, { kind: "Trampa" })).toBe(3);
  expect(g.labDamage).toEqual([
    {
      kind: "Trampa",
      targetId: "a",
      amount: 12,
      before: 3,
      after: 0,
      absorbed: 5,
    },
  ]);
});
