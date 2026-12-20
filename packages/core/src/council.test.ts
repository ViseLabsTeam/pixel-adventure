import { describe, expect, it, vi } from "vitest";
import { prototype as content } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  effectiveStats,
  enableDungeon,
  resolve,
  validateStage,
  type Action,
  type Game,
} from "./index";
import { resolveHits } from "./resolve-hits";
import { beginStop } from "./road";
import { clearRoom } from "./dungeon";

const open = { type: "OPEN_TREASURE", potion: null } as const;
const ready = { type: "READY_ROOM" } as const;
const yes = { type: "ROAD_VOTE", accept: true } as const;
const no = { type: "ROAD_VOTE", accept: false } as const;
function act(g: Game, action: Action, id = "one", roll = 1) {
  return resolve(g, id, action, content, () => roll);
}
function start() {
  let g = createGame("party", "ABC234", content);
  enableDungeon(g, content, 1);
  g = addPlayer(g, "one", "Sol", "warrior", content);
  g = addPlayer(g, "two", "Luz", "mage", content);
  return resolve(g, null, { type: "START" }, content, () => 1);
}
function vault(stop: number, first: number) {
  let g = start();
  g.enemies.forEach((e) => (e.hp = 0));
  clearRoom(g);
  beginStop(g, () => stop);
  g = act(g, open, "one", first);
  return act(g, open, "two");
}
const approve = (g: Game) => act(act(g, yes), yes, "two");
const advance = (g: Game) => act(act(g, ready), ready, "two");

describe("consejo de la compañía", () => {
  it("la apuesta táctica cobra una vez, sin deuda, y respeta un voto negativo", () => {
    const g = vault(2, 1);
    g.tactical = true;
    g.players[0].resource = 40;
    g.players[1].resource = 300;
    g.players[1].coins = 5;
    const voted = act(g, yes);
    const lost = act(voted, yes, "two", 2);
    expect(lost.players.map((p) => [p.coins, p.resource])).toEqual([
      [0, 0],
      [2, 200],
    ]);
    expect(() => act(lost, yes, "two")).toThrow();
    expect(act(voted, no, "two").players).toEqual(g.players);
    expect(approve(g).players.map((p) => [p.coins, p.resource])).toEqual([
      [5, 40],
      [8, 300],
    ]);
  });
  it("la habitación secreta cobra hasta 100 de recurso y conserva el límite de monedas", () => {
    const g = vault(1, 3);
    g.tactical = true;
    g.players[0].coins = 49;
    g.players[0].resource = 60;
    g.players[1].resource = 250;
    expect(approve(g).players.map((p) => [p.coins, p.resource])).toEqual([
      [50, 0],
      [4, 150],
    ]);
  });
  it.each([
    [2, 2, "sacrifice", 36],
    [6, 2, "risk", 27],
  ] as const)(
    "acumula el riesgo de %s con el pacto grupal y redondea una sola vez",
    (stop, variant, choice, percent) => {
      const g = vault(stop, variant);
      g.tactical = true;
      const agreed = approve(g);
      const result = act(agreed, { type: "ROAD_DEAL", choice }, "one", 2);
      expect(result.players[0].coins).toBe(choice === "risk" ? 0 : 2);
      const next = advance(result);
      const [a, b] = next.players;
      expect(a.hp).toBe(Math.floor((a.stats.maxHp * percent) / 100));
      expect(b.hp).toBe(Math.floor((b.stats.maxHp * 60) / 100));
      expect(next.roadStop).toBeUndefined();
    },
  );
  it("exige actor, cofre y solo un voto por persona", () => {
    const g = start();
    expect(() => act(g, yes)).toThrow();
    g.enemies.forEach((e) => (e.hp = 0));
    clearRoom(g);
    beginStop(g, () => 2);
    const first = act(g, open);
    expect(() => resolve(first, null, yes, content, () => 1)).toThrow();
    expect(() => act(first, yes, "two")).toThrow();
    const voted = act(first, yes);
    expect(() => act(voted, no)).toThrow();
    expect(voted.roadStop?.council?.votes).toEqual([
      { playerId: "one", accept: true },
    ]);
    const tied = act(act(voted, open, "two"), no, "two");
    expect(tied.roadStop?.council?.result).toBe("declined");
    expect(tied.players[0].coins).toBe(2);
    expect(() => validateStage(tied, content)).not.toThrow();
  });
  it("cobra el mercader solo a quien puede recargar y la habitación da dos monedas", () => {
    const g = vault(1, 1);
    g.players[1].resource = content.resource.max;
    const trade = approve(g);
    expect(trade.roadStop?.council?.kind).toBe("merchant");
    expect(trade.players.map((p) => [p.coins, p.resource])).toEqual([
      [1, 200],
      [2, 300],
    ]);
    const room = approve(vault(1, 3));
    expect(room.roadStop?.council?.kind).toBe("secret");
    expect(room.players.map((p) => p.coins)).toEqual([4, 4]);
  });
  it("el altar se combina con beneficios personales, no acumula el costo y solo dura una fase", () => {
    const g = vault(1, 2);
    expect(g.roadStop?.council?.kind).toBe("altar");
    const plain = advance(g);
    const result = advance(approve(g));
    expect(result.dungeon?.bloodPact).toBe(true);
    expect(result.players[0].hp).toBe(
      Math.floor(result.players[0].stats.maxHp * 0.75),
    );
    expect(effectiveStats(result, result.players[0]).physicalDamage).toBe(
      effectiveStats(plain, plain.players[0]).physicalDamage! + 3,
    );
    result.enemies.forEach((e) => (e.hp = 0));
    clearRoom(result);
    beginStop(result, () => 2);
    expect(result.dungeon?.bloodPact).toBeUndefined();
  });
  it("una apuesta compartida consume un D2 una sola vez al cerrar", () => {
    const g = vault(2, 1);
    const roll = vi.fn(() => 2);
    const first = resolve(g, "one", yes, content, roll);
    expect(roll).not.toHaveBeenCalled();
    const lost = resolve(first, "two", yes, content, roll);
    expect(lost.players.map((p) => p.coins)).toEqual([1, 1]);
    expect(() => resolve(lost, "two", yes, content, roll)).toThrow();
    expect(roll.mock.calls).toEqual([[2]]);
    expect(approve(g).players.map((p) => p.coins)).toEqual([5, 5]);
    expect(() => act(first, yes, "two", 3)).toThrow();
    expect(first.roadStop?.council?.result).toBeUndefined();
  });
  it("la maldición respeta identidad y clase, se desactiva al sacar la pieza y se valida entre fases", () => {
    const g = vault(2, 2);
    const id = g.players[0].equipment.helmet!;
    const putAway = { type: "UNEQUIP", slot: "helmet" } as const;
    expect(() =>
      act(act(g, putAway), { type: "DISCARD_ITEM", itemId: id }),
    ).toThrow();
    const result = approve(g);
    expect(result.items[id].gear).toMatchObject({
      cursed: true,
      rarity: "legendary",
      set: { id: "warrior" },
    });
    expect(g.items[id].gear?.cursed).toBeUndefined();
    const base = effectiveStats(g, g.players[0]);
    const cursed = effectiveStats(result, result.players[0]);
    expect(cursed.defense).toBe(base.defense - 2);
    expect(cursed.physicalDamage).toBe(base.physicalDamage! + 3);
    const away = act(result, putAway);
    expect(effectiveStats(away, away.players[0]).physicalDamage).toBe(
      base.physicalDamage,
    );
    const next = advance(result);
    expect(next.dungeon?.cursedRooms).toEqual([1]);
    expect(() => validateStage(next, content)).not.toThrow();
    delete next.dungeon!.cursedRooms;
    expect(() => validateStage(next, content)).toThrow();
  });
});

function strike(
  variant: number,
  skill: "special" | "ultimate",
  fullSet = false,
) {
  const g = start();
  const p = g.players[0];
  const first = g.enemies[0];
  const second = g.enemies[1];
  first.hp = first.maxHp = second.maxHp = 100;
  second.hp = 50;
  p.hp -= 10;
  p.resource = 0;
  for (const key of [
    "legendary",
    ...(fullSet ? ["helm", "boots", "chest", "gauntlets", "greaves"] : []),
  ]) {
    const id = content.treasureVariants["warrior-set-" + key][variant];
    const entry = content.items[id];
    g.items[id] = { ...entry, id, definitionId: id, ownerId: p.id };
    p.equipment[entry.slot!] = id;
  }
  resolveHits(
    g,
    content,
    p,
    [first, second],
    { actorId: p.id, ability: skill, targetId: first.id, d20: 12 },
    3,
  );
  return {
    player: p,
    damage: g.events.filter((e) => e.kind === "ATTACK").map((e) => e.amount!),
  };
}

it("los tres legendarios respetan blancos, umbral y límite de una activación, el conjunto devuelve recurso", () => {
  const aim = strike(0, "special");
  const agile = strike(1, "special");
  const leech = strike(2, "special");
  expect(aim.damage).toEqual([agile.damage[0] + 4, agile.damage[1]]);
  expect(agile.player.resource).toBe(50);
  expect(leech.player.hp).toBe(aim.player.hp + 4);
  expect(strike(1, "ultimate").player.resource).toBe(0);
  expect(strike(1, "ultimate", true).player.resource).toBe(50);
});
