import { randomUUID } from "node:crypto";
import { it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  createGame,
  addPlayer,
  enableDungeon,
  resolve,
  type Game,
} from "@umbral/core";
import { commandSchema, gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function openChest(stop = 3, inscription = 1) {
  let g = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  const id = randomUUID();
  g = addPlayer(g, id, "Sol", "warrior", prototype);
  g = addPlayer(g, randomUUID(), "Luz", "mage", prototype);
  g = resolve(g, null, { type: "START" }, prototype, () => 1);
  Object.assign(g.enemies[0], {
    x: g.players[0].x + 1,
    y: g.players[0].y,
    hp: 1,
  });
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  g = resolve(
    g,
    id,
    { type: "ATTACK", targetId: g.enemies[0].id },
    prototype,
    (s) => (s === 20 ? 20 : 1),
  );
  let first = true;
  g = resolve(g, id, { type: "ROLL_ATTACK_D6" }, prototype, () => {
    if (!first) return stop;
    first = false;
    return 3;
  });
  g = resolve(
    g,
    id,
    { type: "OPEN_TREASURE", potion: null },
    prototype,
    () => inscription,
  );
  return g;
}
function visit() {
  const g = openChest();
  return resolve(
    g,
    g.players[0].id,
    { type: "ROAD_DEAL", choice: "chest" },
    prototype,
    () => 1,
  );
}
it.each(["merchant", "mimic"] as const)(
  "el botín de %s exige el trato de esta sala",
  (kind) => {
    const g = openChest();
    g.roadStop = { kind, deals: [] };
    const withPrize = resolve(
      g,
      g.players[0].id,
      { type: "ROAD_DEAL", choice: kind === "merchant" ? "gear" : "risk" },
      prototype,
      () => 1,
    );
    expect(() => reload(withPrize)).not.toThrow();
    const inconsistent = structuredClone(withPrize);
    inconsistent.players[0].boon = "bite";
    expect(() => reload(inconsistent)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
    withPrize.roadStop!.deals = [];
    expect(() => reload(withPrize)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  },
);

const reload = (g: Game) => validateSave(JSON.parse(JSON.stringify(g)));

it.each([
  ["alchemist", "blaze", "might"],
  ["alchemist", "bark", "ward"],
  ["raven", "feather", "grace"],
  ["raven", "toss", undefined],
] as const)(
  "valida el beneficio individual de %s al elegir %s",
  (kind, choice, boon) => {
    const game = openChest();
    game.roadStop = { kind, deals: [] };
    expect(() => reload(game)).toThrow();
    game.tactical = true;
    game.roadStop.discovery = "crypt";
    const next = resolve(
      game,
      game.players[0].id,
      { type: "ROAD_DEAL", choice },
      prototype,
      () => 1,
    );
    const loaded = reload(next);
    expect(loaded.players[0].boon).toBe(boon);
    expect(loaded.players[1].boon).toBeUndefined();
    expect(loaded.roadStop).toEqual(next.roadStop);
    const invalid = structuredClone(loaded);
    invalid.players[0].boon = "fury";
    expect(() => reload(invalid)).toThrow();
    const other = structuredClone(loaded);
    other.roadStop!.kind = kind === "raven" ? "alchemist" : "raven";
    expect(() => reload(other)).toThrow();
    if (choice === "toss") {
      loaded.roadStop!.deals[0].result = "Premio inventado";
      expect(() => reload(loaded)).toThrow();
    }
  },
);

it("un identificador de tesoro no habilita maldiciones en el mapa abierto", () => {
  const ownerId = randomUUID();
  const g = addPlayer(
    createGame(randomUUID(), "ABC234", prototype),
    ownerId,
    "Sol",
    "warrior",
    prototype,
  );
  const id = ownerId + ":treasure:1:1";
  const definitionId = "warrior-set-helm";
  const item = structuredClone(prototype.items[definitionId]);
  g.items[id] = { ...item, id, ownerId, definitionId };
  g.players[0].equipment.helmet = id;
  expect(() => reload(g)).not.toThrow();
  g.items[id].gear!.rarity = "legendary";
  g.items[id].gear!.cursed = true;
  expect(() => reload(g)).toThrow(
    expect.objectContaining({ code: "INVENTORY_CORRUPT" }),
  );
});

it("la votación se recupera sin repetir premios y rechaza votos y maldiciones inventadas", () => {
  const g = openChest(2, 2);
  const [one, two] = g.players;
  const action = { type: "ROAD_VOTE", accept: true } as const;
  const request = { commandId: randomUUID(), expectedRevision: 5, action };
  expect(commandSchema.safeParse(request).success).toBe(true);
  for (const extra of [{ accept: 1 }, { playerId: two.id }, { result: "won" }])
    expect(
      commandSchema.safeParse({ ...request, action: { ...action, ...extra } })
        .success,
    ).toBe(false);
  const voted = reload(resolve(g, one.id, action, prototype, () => 1));
  const duplicate = structuredClone(voted);
  duplicate.roadStop!.council!.votes.push({ playerId: one.id, accept: false });
  expect(() => reload(duplicate)).toThrow();
  const premature = structuredClone(voted);
  premature.roadStop!.council!.result = "passed";
  expect(() => reload(premature)).toThrow();
  const both = resolve(
    voted,
    two.id,
    { type: "OPEN_TREASURE", potion: null },
    prototype,
    () => 1,
  );
  const won = reload(resolve(both, two.id, action, prototype, () => 1));
  const view = gameViewSchema.parse(
    projectView(
      won,
      {
        campaignId: g.id,
        playerId: null,
        role: "DISPLAY",
        tokenHash: "fixture",
      },
      [],
      null,
    ),
  );
  expect(view.roadStop?.council).toMatchObject({
    kind: "curse",
    result: "passed",
  });
  expect(view.items[one.equipment.helmet!].gear?.cursed).toBe(true);
  expect(() => resolve(won, two.id, action, prototype, () => 1)).toThrow();
  const forgery = structuredClone(won);
  delete forgery.items[one.equipment.helmet!].gear!.cursed;
  expect(() => reload(forgery)).toThrow();
});

it("conserva runa, monedas y trato, reservando las estadísticas para el desenlace", () => {
  const g = visit();
  const loaded = reload(g);
  const view = gameViewSchema.parse(
    projectView(
      loaded,
      {
        campaignId: g.id,
        playerId: null,
        role: "DISPLAY",
        tokenHash: "fixture",
      },
      [],
      null,
    ),
  );
  expect(view.roadStop).toEqual(g.roadStop);
  expect(view.players[0]).toMatchObject({
    coins: 1,
    rune: g.players[0].equipment.chest,
  });
  expect(view.players[0].battleStats).toBeUndefined();
  expect(loaded.players[0].battleStats).toMatchObject({
    equipmentFound: 1,
    kills: 1,
  });
  const summary = projectView(
    { ...loaded, status: "LOST" },
    {
      campaignId: g.id,
      playerId: null,
      role: "DISPLAY",
      tokenHash: "fixture",
    },
    [],
    null,
  );
  expect(gameViewSchema.parse(summary).players[0].battleStats).toEqual(
    loaded.players[0].battleStats,
  );
  expect(() =>
    resolve(
      loaded,
      g.players[0].id,
      { type: "ROAD_DEAL", choice: "chest" },
      prototype,
      () => 1,
    ),
  ).toThrow(expect.objectContaining({ code: "STOP_USED" }));
});
it("rechaza alterar el tipo de parada, el titular, las monedas y la misma decisión repetida", () => {
  const valid = visit();
  for (const change of [
    (g: Game) => (g.roadStop!.kind = "merchant"),
    (g: Game) => (g.roadStop!.deals[0].playerId = g.players[1].id),
    (g: Game) => g.roadStop!.deals.push(g.roadStop!.deals[0]),
    (g: Game) => (g.players[0].coins = -1),
    (g: Game) => (g.players[0].rune = g.players[1].equipment.chest!),
    (g: Game) => (g.players[0].rune = g.players[0].equipment.helmet!),
  ]) {
    const g = structuredClone(valid);
    change(g);
    expect(() => reload(g)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  }
});
it("rechaza ventajas sin trato y presentaciones de jefe en la sala del tesoro", () => {
  const g = visit();
  const free = structuredClone(g);
  free.players[1].boon = "fury";
  expect(() => reload(free)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
  const intro = structuredClone(g);
  intro.bossIntroUntil = 5500;
  intro.animationUntil = 5500;
  expect(() => reload(intro)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
});
it("el control solo elige una opción, sin poder fijar actor, precio ni resultado", () => {
  const action = { type: "ROAD_DEAL", choice: "risk" };
  const request = { commandId: randomUUID(), expectedRevision: 5, action };
  expect(commandSchema.safeParse(request).success).toBe(true);
  for (const extra of [
    { playerId: randomUUID() },
    { coins: 0 },
    { roll: 1 },
    { choice: "free" },
  ]) {
    expect(
      commandSchema.safeParse({ ...request, action: { ...action, ...extra } })
        .success,
    ).toBe(false);
  }
});
