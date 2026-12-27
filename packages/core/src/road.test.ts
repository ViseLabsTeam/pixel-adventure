import { describe, it, expect, vi } from "vitest";
import { prototype } from "@umbral/content/prototype";
import { beginStop } from "./road";
import { clearRoom } from "./dungeon";
import {
  addPlayer,
  createGame,
  enableDungeon,
  effectiveStats,
  resolve,
  validateStage,
  type Action,
  type Game,
} from "./index";

const open = { type: "OPEN_TREASURE", potion: null } as const;
const ready = { type: "READY_ROOM" } as const;
type Choice = Extract<Action, { type: "ROAD_DEAL" }>["choice"];
const deal = (choice: Choice): Action => ({ type: "ROAD_DEAL", choice });
function act(
  g: Game,
  action: Action,
  actor = "one",
  dice: (sides: number) => number = () => 1,
) {
  return resolve(g, actor, action, prototype, dice);
}
function start(tactical = false) {
  let g = createGame("road", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  if (tactical) g.tactical = true;
  g = addPlayer(g, "one", "Sol", "warrior", prototype);
  g = addPlayer(g, "two", "Luz", "mage", prototype);
  return resolve(g, null, { type: "START" }, prototype, () => 1);
}

function tacticalVault(roll: number) {
  const game = start(true);
  for (const enemy of game.enemies) enemy.hp = 0;
  clearRoom(game);
  delete game.plan;
  const dice = vi.fn(() => roll);
  beginStop(game, dice);
  expect(dice.mock.calls).toEqual([[8]]);
  return game;
}
function kill(game: Game, roll: number) {
  const g = structuredClone(game);
  const target = g.enemies[0];
  g.enemies.forEach((e) => (e.hp = 0));
  Object.assign(target, { hp: 1, x: g.players[0].x + 1, y: g.players[0].y });
  const d20 = act(g, { type: "ATTACK", targetId: target.id }, "one", (s) =>
    s === 20 ? 20 : 1,
  );
  const dice = vi
    .fn<(sides: number) => number>()
    .mockReturnValueOnce(6)
    .mockReturnValueOnce(roll);
  const next = act(d20, { type: "ROLL_ATTACK_D6" }, "one", dice);
  expect(dice.mock.calls).toEqual([[6], [6]]);
  expect(next.dungeon?.treasure).toBe(true);
  return next;
}
const stop = (n: number) => act(kill(start(), n), open);
const advance = (g: Game) => act(act(act(g, open, "two"), ready, "two"), ready);
function reject(g: Game, action: Action, code: string, who = "one") {
  const dice = vi.fn(() => 1);
  const saved = structuredClone(g);
  expect(() => act(g, action, who, dice)).toThrow(
    expect.objectContaining({ code }),
  );
  expect(dice).not.toHaveBeenCalled();
  expect(g).toEqual(saved);
}

describe("encuentros entre salas", () => {
  it("el D8 conserva los seis encuentros anteriores y rechaza valores imposibles", () => {
    for (let i = 1; i <= 6; i++)
      expect(tacticalVault(i).roadStop!.kind).toBe(
        kill(start(), i).roadStop!.kind,
      );
    for (const roll of [0, 7.5, 9])
      expect(() => tacticalVault(roll)).toThrow(
        expect.objectContaining({ code: "INVALID_ROLL" }),
      );
  });

  it("la mezcla es personal y dura una fase, exige el recurso y nunca se acumula", () => {
    const vault = tacticalVault(7);
    expect(vault.roadStop?.kind).toBe("alchemist");
    reject(vault, deal("blaze"), "STOP_UNAVAILABLE");
    const g = act(act(vault, open), open, "two");
    g.players[0].resource = 99;
    reject(g, deal("blaze"), "NOT_ENOUGH_RESOURCE");
    reject(g, deal("toss"), "INVALID_CHOICE");
    g.players[0].resource = 100;
    g.players[1].resource = 150;
    const dice = vi.fn(() => 1);
    const first = act(g, deal("blaze"), "one", dice);
    expect(first.players[0]).toMatchObject({ boon: "might", resource: 0 });
    expect(first.players[1]).toEqual(g.players[1]);
    reject(first, deal("bark"), "STOP_USED");
    const second = act(first, deal("bark"), "two", dice);
    expect(dice).not.toHaveBeenCalled();
    expect(second.players[1]).toMatchObject({ boon: "ward", resource: 50 });
    const enter = (game: Game) => act(act(game, ready), ready, "two");
    const next = enter(second);
    const normal = enter(g);
    const stats = (game: Game, i: number) =>
      effectiveStats(game, game.players[i]);
    expect(stats(next, 0).physicalDamage).toBe(
      stats(normal, 0).physicalDamage! + 2,
    );
    expect(stats(next, 1).defense).toBe(stats(normal, 1).defense + 2);
    expect(stats(next, 1).resistance).toBe(stats(normal, 1).resistance + 2);
    beginStop(next, () => 1);
    expect(next.players.every((p) => !p.boon)).toBe(true);
  });

  it("el cuervo cobra una sola vez, la pluma es personal y la apuesta respeta el monedero", () => {
    const g = act(tacticalVault(8), open);
    expect(g.roadStop?.kind).toBe("raven");
    reject(g, deal("bark"), "INVALID_CHOICE");
    g.players[0].coins = 0;
    reject(g, deal("feather"), "NO_COINS");
    reject(g, deal("toss"), "NO_COINS");
    g.players[0].coins = 49;
    reject(g, deal("toss"), "COIN_LIMIT");
    const dice = vi.fn(() => 1);
    const bought = act(g, deal("feather"), "one", dice);
    expect(dice).not.toHaveBeenCalled();
    expect(bought.players[0]).toMatchObject({ coins: 48, boon: "grace" });
    expect(bought.players[1].boon).toBeUndefined();
    reject(bought, deal("toss"), "STOP_USED");
    g.players[0].coins = 48;
    const won = act(g, deal("toss"), "one", dice);
    expect(won.players[0].coins).toBe(50);
    expect(dice.mock.calls).toEqual([[2]]);
    reject(won, deal("toss"), "STOP_USED");
    g.players[0].coins = 1;
    const lost = act(g, deal("toss"), "one", () => 2);
    expect(lost.players[0].coins).toBe(0);
    expect(() => act(g, deal("toss"), "one", () => 3)).toThrow(
      expect.objectContaining({ code: "INVALID_ROLL" }),
    );
    expect(g.players[0].coins).toBe(1);
    expect(g.roadStop!.deals).toHaveLength(0);
  });
  it("requiere cofre abierto y elección válida antes de confirmar", () => {
    const g = kill(start(), 6);
    expect(g.roadStop).toEqual({ kind: "mimic", deals: [] });
    reject(g, deal("risk"), "STOP_UNAVAILABLE");
    const opened = act(g, open);
    reject(opened, deal("might"), "INVALID_CHOICE");
    reject(act(opened, ready), deal("risk"), "WRONG_PHASE");
    reject(start(), deal("risk"), "WRONG_PHASE");
    for (const n of [0, 7, 1.5])
      expect(() => kill(start(), n)).toThrow(
        expect.objectContaining({ code: "INVALID_ROLL" }),
      );
  });
  it("cuenta las bajas, los críticos, equipo real y vida recuperada sin repetir al avanzar", () => {
    const g = stop(1);
    expect(g.players[0].battleStats).toMatchObject({
      kills: 1,
      criticals: 1,
      damageDealt: 1,
      equipmentFound: 1,
    });
    expect(g.players[0].coins).toBe(2);
    const bought = act(g, deal("gear"));
    expect(bought.players[0].coins).toBe(0);
    expect(bought.items["one:road:1:1"]).toMatchObject({
      ownerId: "one",
      gear: { set: { id: "warrior" } },
    });
    reject(bought, deal("potion"), "STOP_USED");
    const next = advance(bought);
    expect(next.roadStop).toBeUndefined();
    const p = next.players[0];
    p.hp -= 2;
    const used = act(next, { type: "USE_ITEM", itemId: p.potions[0]! });
    expect(used.players[0].battleStats).toMatchObject({
      healing: 2,
      equipmentFound: 2,
      criticals: 1,
    });
    expect(used.players[1].battleStats).toMatchObject({
      healing: 0,
      equipmentFound: 1,
      criticals: 0,
    });
  });
  it("no descuenta por error del mercader y permite comprar una poción", () => {
    const g = stop(1);
    g.players[0].coins = 1;
    reject(g, deal("gear"), "NO_COINS");
    const bought = act(g, deal("potion"));
    expect(bought.players[0].coins).toBe(0);
    expect(bought.players[0].potions).toContain("one:road:1:1");
    expect(bought.items["one:road:1:1"].definitionId).toBe("tonic");
  });
  it("el pacto aplica el costo sobre la vida restaurada y dura solo un combate", () => {
    const g = stop(2);
    const normal = advance(g);
    const bound = advance(act(g, deal("sacrifice")));
    const p = bound.players[0];
    expect(p.hp).toBe(Math.floor(p.stats.maxHp * 0.75));
    expect(effectiveStats(bound, p).physicalDamage).toBe(
      (effectiveStats(normal, normal.players[0]).physicalDamage ?? 0) + 4,
    );
    expect(kill(bound, 1).players[0].boon).toBeUndefined();
  });
  it.each(["weapon", "chest"] as const)(
    "el herrero cobra una moneda por %s solo al dueño y una vez por parada",
    (slot) => {
      const game = act(stop(3), open, "two");
      const paid = act(game, deal(slot));
      expect(paid.players.map((p) => p.coins)).toEqual([1, 2]);
      expect(paid.players[0].rune).toBe(game.players[0].equipment[slot]);
      reject(paid, deal("weapon"), "STOP_USED");
      const both = act(paid, deal("chest"), "two");
      expect(both.players.map((p) => p.coins)).toEqual([1, 1]);
      expect(both.roadStop?.deals).toHaveLength(2);
      expect(() => validateStage(both, prototype)).not.toThrow();
      const withoutPiece = act(game, { type: "UNEQUIP", slot });
      reject(withoutPiece, deal(slot), "NO_GEAR");
      game.players[0].coins = 0;
      reject(game, deal(slot), "NO_COINS");
    },
  );
  it("solo reemplaza la runa anterior al grabar otra pieza y conserva el saldo entre fases", () => {
    const first = act(stop(3), deal("weapon"));
    const second = act(kill(advance(first), 3), open);
    expect(second.players[0].coins).toBe(3);
    reject(second, deal("weapon"), "NO_GEAR");
    const replaced = act(second, deal("chest"));
    expect(replaced.players[0]).toMatchObject({
      coins: 2,
      rune: second.players[0].equipment.chest,
    });
    expect(effectiveStats(replaced, replaced.players[0]).physicalDamage).toBe(
      effectiveStats(second, second.players[0]).physicalDamage! - 2,
    );
  });
  it("graba la pieza del dueño y solo se activa al equiparla", () => {
    const g = stop(3);
    const p = g.players[0];
    const normal = effectiveStats(g, p);
    const next = act(g, deal("chest"));
    expect(next.players[0].rune).toBe(p.equipment.chest);
    expect(effectiveStats(next, next.players[0]).resistance).toBe(
      normal.resistance + 2,
    );
    const away = act(next, { type: "UNEQUIP", slot: "chest" });
    expect(
      effectiveStats(away, away.players[0]).resistance,
    ).toBeLessThanOrEqual(normal.resistance);
    const lost = act(away, {
      type: "DISCARD_ITEM",
      itemId: p.equipment.chest!,
    });
    expect(lost.players[0].rune).toBeUndefined();
    expect(() => validateStage(lost, prototype)).not.toThrow();
  });
  it("fogata personal y santuario grupal con una sola bendición", () => {
    const rested = advance(act(stop(4), deal("rest")));
    expect(rested.players.map((p) => p.boon)).toEqual(["ward", undefined]);
    const blessed = act(act(stop(5), open, "two"), deal("grace"));
    expect(blessed.players.map((p) => p.boon)).toEqual(["grace", "grace"]);
    reject(blessed, deal("might"), "STOP_USED", "two");
  });
  it("el mimético resuelve un D2 una vez y nunca duplica el botín", () => {
    const g = stop(6);
    const dice = vi.fn(() => 1);
    const win = act(g, deal("risk"), "one", dice);
    expect(dice.mock.calls).toEqual([[2]]);
    expect(win.items["one:road:1:1"]).toMatchObject({
      ownerId: "one",
      gear: { rarity: "legendary", set: { id: "warrior" } },
    });
    reject(win, deal("risk"), "STOP_USED");
    const bitten = advance(act(g, deal("risk"), "one", () => 2));
    expect(bitten.players[0].hp).toBe(
      Math.floor(bitten.players[0].stats.maxHp * 0.75),
    );
    expect(bitten.items["one:road:1:1"]).toBeUndefined();
    expect(() => act(g, deal("risk"), "one", () => 3)).toThrow(
      expect.objectContaining({ code: "INVALID_ROLL" }),
    );
  });
});
