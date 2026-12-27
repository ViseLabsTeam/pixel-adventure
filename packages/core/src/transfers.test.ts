import { expect, it, vi } from "vitest";
import { prototype as content } from "@umbral/content/prototype";
import { commandSchema, eventSchema } from "@umbral/protocol";
import { waveCleared } from "./abyss";
import { clearRoom } from "./dungeon";
import { beginStop } from "./road";
import {
  addPlayer,
  assertInventory,
  createGame,
  enableAbyss,
  enableDungeon,
  resolve,
  validateCombat,
  validateStage,
  type Action,
  type Game,
} from "./index";

function reload(input: Game) {
  const game: Game = JSON.parse(JSON.stringify(input));
  assertInventory(game, content);
  validateStage(game, content);
  validateCombat(game, content);
  return game;
}
function act(g: Game, action: Action, id: string | null = "one") {
  const dice = vi.fn(() => 1);
  const result = resolve(g, id, action, content, dice);
  if (action.type.startsWith("TRANSFER")) expect(dice).not.toHaveBeenCalled();
  return reload(result);
}
function start(abyss = false, legacy = false, third = false) {
  const empty = createGame("sharing", "ABC234", content);
  enableDungeon(empty, content, 1);
  empty.tactical = true;
  if (abyss) enableAbyss(empty);
  let g = addPlayer(empty, "one", "Sol", "warrior", content);
  g = addPlayer(g, "two", "Luz", "mage", content);
  if (third) g = addPlayer(g, "three", "Mar", "archer", content);
  if (legacy) {
    // Los guardados de las primeras versiones pueden repetir un guerrero.
    const old = addPlayer(empty, "two", "Luz", "warrior", content);
    const { slot, x, y } = g.players[1];
    g.players[1] = { ...old.players[0], slot, x, y };
    for (const item of Object.values(g.items))
      if (item.ownerId === "two") delete g.items[item.id];
    Object.assign(g.items, old.items);
  }
  return act(g, { type: "START" }, null);
}
function rest(abyss = false, legacy = false, stop = 1, third = false) {
  const g = start(abyss, legacy, third);
  for (const enemy of g.enemies) enemy.hp = 0;
  delete g.plan;
  clearRoom(g);
  if (abyss) waveCleared(g);
  else beginStop(g, () => stop);
  return reload(g);
}
function reject(
  game: Game,
  action: Action,
  code: string,
  id: string | null = "one",
) {
  const before = structuredClone(game);
  expect(() => act(game, action, id)).toThrow(
    expect.objectContaining({ code }),
  );
  expect(game).toEqual(before);
}
const open = { type: "OPEN_TREASURE", potion: "cleanse" } as const;
const coins = (amount: number, targetId = "two") =>
  ({ type: "TRANSFER_COINS", targetId, amount }) as const;
const give = (itemId: string, targetId = "two") =>
  ({ type: "TRANSFER_ITEM", targetId, itemId }) as const;

it("solo acepta órdenes con destinatario, sin actor ni resultados del cliente", () => {
  const uuid = "00000000-0000-4000-8000-000000000001";
  const valid = (action: unknown) =>
    commandSchema.safeParse({ commandId: uuid, expectedRevision: 1, action })
      .success;
  expect(valid(coins(50, uuid))).toBe(true);
  expect(valid(give("one:potion", uuid))).toBe(true);
  for (const action of [
    coins(1),
    coins(0, uuid),
    coins(51, uuid),
    coins(1.4, uuid),
    give("", uuid),
    give("x".repeat(101), uuid),
    { ...coins(1, uuid), actorId: uuid },
    { ...give("foo", uuid), ownerId: uuid },
  ])
    expect(valid(action)).toBe(false);
});

it("conserva el origen de una poción inicial entre tres dueños y detecta su pérdida", () => {
  const g = rest(false, false, 1, true);
  const id = g.players[0].potions[0]!;
  const third = act(act(g, give(id)), give(id, "three"), "two");
  expect(third.items[id]).toMatchObject({ ownerId: "three", originId: "one" });
  const returned = act(third, give(id, "one"), "three");
  expect(returned.items[id]).toEqual(g.items[id]);
  expect(
    returned.players.flatMap((p) => p.potions).filter((item) => item === id),
  ).toHaveLength(1);
  delete third.items[id].originId;
  expect(() => reload(third)).toThrow();
});

it.each([false, true])(
  "comparte en ambos modos, sin volver a tirar ni duplicar el objeto (Abismo %s)",
  (abyss) => {
    const g = rest(abyss);
    g.mode = abyss ? "ONLINE" : "LOCAL";
    const id = g.players[0].potions[0]!;
    const next = act(g, give(id));
    expect(next.players[0].potions[0]).toBeNull();
    expect(next.players[1].potions[1]).toBe(id);
    expect(next.items[id]).toEqual({
      ...g.items[id],
      originId: "one",
      ownerId: "two",
    });
    expect(Object.keys(next.items)).toEqual(Object.keys(g.items));
    expect(eventSchema.parse(next.events.at(-1))).toMatchObject({
      kind: "ITEM_TRANSFER",
      actorId: "one",
      targetId: "two",
      itemId: id,
    });
    expect(
      eventSchema.safeParse({ ...next.events.at(-1), itemId: undefined })
        .success,
    ).toBe(false);
    reject(next, give(id), "INVALID_ITEM");
    const back = act(next, give(id, "one"), "two");
    expect(back.items).toEqual(g.items);
    expect(back.players).toMatchObject(g.players);
    expect(back.players.map((p) => p.battleStats?.equipmentFound)).toEqual([
      0, 0,
    ]);
  },
);

it("valida el cofre y la compra contra el dueño original aunque el receptor aún no haya abierto", () => {
  const g = act(act(rest(), open), { type: "ROAD_DEAL", choice: "potion" });
  const chest = "one:treasure:1:1:potion";
  const road = "one:road:1:1";
  const next = act(act(g, give(chest)), give(road));
  expect(next.dungeon?.claimed).toEqual(["one"]);
  expect(next.players[1].potions).toEqual(["two:potion", chest, road, null]);
  const full = act(next, open, "two");
  reject(full, give("one:potion"), "INVENTORY_FULL");
  for (const id of [chest, road]) {
    const corrupt = structuredClone(next);
    corrupt.items[id].originId = "other";
    expect(() => reload(corrupt)).toThrow();
    delete corrupt.items[id].originId;
    expect(() => reload(corrupt)).toThrow();
  }
});

it("protege equipo, clase y runas y permite una pieza compatible sin cambiar la equipada", () => {
  const g = act(rest(), open);
  const id = "one:treasure:1:1";
  reject(g, give(id), "ITEM_LOCKED");
  const slot = g.items[id].slot!;
  const unequip = { type: "UNEQUIP", slot } as const;
  reject(act(g, unequip), give(id), "ITEM_WRONG_CLASS");
  const sameClass = act(act(rest(false, true), open), unequip);
  const next = act(sameClass, give(id));
  expect(next.players[1].inventory[0]).toBe(id);
  expect(next.players[1].equipment).toEqual(sameClass.players[1].equipment);
  expect(next.items[id].gear).toEqual(sameClass.items[id].gear);
  let full = act(sameClass, open, "two");
  for (const slot of ["chest", "boots", "weapon"] as const)
    full = act(full, { type: "UNEQUIP", slot }, "two");
  if (full.players[1].inventory.includes(null))
    full = act(full, { type: "ROAD_DEAL", choice: "gear" }, "two");
  reject(full, give(id), "INVENTORY_FULL");
  const withRune = act(rest(false, true), { type: "UNEQUIP", slot: "weapon" });
  const weapon = withRune.players[0].inventory[0]!;
  withRune.players[0].rune = weapon;
  reject(withRune, give(weapon), "ITEM_LOCKED");
});

it("retiene la pieza hasta resolver la maldición y conserva su rareza al compartirla", () => {
  const id = "one:treasure:1:1";
  let g = act(rest(false, true, 4), open);
  expect(g.roadStop?.council?.kind).toBe("curse");
  g = act(g, { type: "UNEQUIP", slot: g.items[id].slot! });
  reject(g, give(id), "ITEM_LOCKED");
  const invalid = structuredClone(g);
  invalid.players[0].inventory[invalid.players[0].inventory.indexOf(id)] = null;
  invalid.players[1].inventory[0] = id;
  Object.assign(invalid.items[id], { ownerId: "two", originId: "one" });
  expect(() => reload(invalid)).toThrow(/Votación/);
  const yes = { type: "ROAD_VOTE", accept: true } as const;
  g = act(act(act(g, open, "two"), yes), yes, "two");
  expect(act(g, give(id)).items[id].gear).toMatchObject({
    cursed: true,
    rarity: "legendary",
  });
});

it.each([false, true])(
  "mueve el saldo exacto y rechaza importes inválidos sin truncar (Abismo %s)",
  (abyss) => {
    const g = rest(abyss);
    g.players[0].coins = 5;
    g.players[1].coins = 46;
    for (const n of [0, -1, 1.2, NaN, Infinity, 51])
      reject(g, coins(n), "INVALID_AMOUNT");
    reject(g, coins(6), "NO_COINS");
    reject(g, coins(5), "COIN_LIMIT");
    const next = act(g, coins(4));
    expect(next.players.map((p) => p.coins)).toEqual([1, 50]);
    expect(eventSchema.parse(next.events.at(-1))).toMatchObject({
      kind: "COIN_TRANSFER",
      actorId: "one",
      targetId: "two",
      amount: 4,
    });
    expect(
      eventSchema.safeParse({ ...next.events.at(-1), amount: 51 }).success,
    ).toBe(false);
  },
);

it("impide operar en combate, suplantar a otro o entregar a quien ya está listo o ausente", () => {
  const g = rest(true);
  reject(g, give("two:potion"), "INVALID_ITEM");
  reject(g, give("__proto__"), "INVALID_ITEM");
  reject(g, coins(1), "NOT_YOUR_TURN", null);
  reject(g, coins(1, "one"), "INVALID_TARGET");
  reject(g, coins(1, "other"), "INVALID_TARGET");
  reject(start(), coins(1), "WRONG_PHASE");
  const ready = act(g, { type: "READY_ROOM" }, "two");
  reject(ready, coins(1), "WRONG_PHASE");
  reject(ready, coins(1, "one"), "WRONG_PHASE", "two");
  const absent = act(g, { type: "READY_ABSENT", playerId: "two" }, null);
  reject(absent, give("one:potion"), "WRONG_PHASE");
});
