import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  planView,
  resolve,
  validateCombat,
  validateStage,
  type Action,
  type Game,
} from "./index";
import { clearRoom } from "./dungeon";
import { beginStop } from "./road";
import type { Charm } from "./secret-room";

const ids = ["warrior", "mage"] as const;
const error = (code: string) => expect.objectContaining({ code });
const unavailable = error("STOP_UNAVAILABLE");
const invalid = error("INVALID_CHARM");

function reload(g: Game) {
  const saved = JSON.parse(JSON.stringify(g)) as Game;
  validateStage(saved, prototype);
  validateCombat(saved, prototype);
  return saved;
}

function step(
  g: Game,
  action: Action,
  id: string | null = null,
  now = g.wheel?.startsAt ?? 1000,
) {
  return resolve(g, id, action, prototype, (s) => (s === 20 ? 18 : 1), now);
}

function start() {
  let g = createGame("secret", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g.tactical = true;
  for (const id of ids) g = addPlayer(g, id, id, id, prototype);
  return step(g, { type: "START" });
}

const advance = (g: Game) => step(g, { type: "ADVANCE_PLAN" });
const take = (g: Game, kind: Charm["kind"], id = "warrior") =>
  resolve(
    g,
    id,
    { type: "TAKE_CHARM", kind },
    prototype,
    () => {
      throw new Error("Elegir una reliquia no debe repetir el sorteo");
    },
    1000,
  );
const open = (g: Game, id: string) =>
  step(g, { type: "OPEN_TREASURE", potion: null }, id);

function settle(g: Game, accept = false) {
  for (const id of ids) {
    g = open(g, id);
    g = step(g, { type: "ROAD_VOTE", accept }, id);
  }
  return reload(g);
}
function enter(g: Game) {
  for (const id of ids) g = step(g, { type: "READY_ROOM" }, id);
  return reload(g);
}

// Aislamos los sorteos de la parada del resto de tiradas de combate.
function treasure(initial = start(), face = 1) {
  const g = structuredClone(initial);
  for (const e of g.enemies) e.hp = 0;
  clearRoom(g);
  delete g.plan;
  const rolls: number[] = [];
  beginStop(g, (s) => {
    rolls.push(s);
    return s === 12 ? face : 1;
  });
  expect(rolls).toEqual(g.dungeon!.room === 2 ? [6, 12] : [6]);
  return reload(g);
}

function second(kind: Charm["kind"] = "stride") {
  return enter(take(settle(treasure()), kind));
}

function kill(g: Game, last = false) {
  const target = g.enemies[0];
  Object.assign(target, { x: 2, y: 3, hp: 1 });
  if (last) for (const e of g.enemies.slice(1)) e.hp = 0;
  const order = step(
    advance(g),
    {
      type: "PLAN_ATTACK",
      order: { kind: "attack", ability: "basic", targetId: target.id },
    },
    "warrior",
  );
  const aim = advance(advance(order));
  expect(aim.wheel?.kind).toBe("attack");
  return step(aim, { type: "STOP_WHEEL" }, "warrior");
}

it("abre la cripta al ganar, espera al Consejo y permite una reliquia por viajero aun al recargar", () => {
  const g = reload(kill(start(), true));
  expect(g.roadStop?.discovery).toBe("crypt");
  expect(() => take(g, "stride")).toThrow(unavailable);
  expect(() => take(open(g, "warrior"), "stride")).toThrow(unavailable);
  const voted = settle(g);
  expect(() => take(voted, "moon")).toThrow(invalid);
  const first = reload(take(voted, "stride"));
  expect(first.events.at(-1)).toMatchObject({
    kind: "CHARM_TAKEN",
    actorId: "warrior",
  });
  expect(() => take(first, "bastion")).toThrow(invalid);
  expect(() =>
    take(step(first, { type: "READY_ROOM" }, "mage"), "bastion", "mage"),
  ).toThrow(error("WRONG_PHASE"));
  const next = enter(take(first, "bastion", "mage"));
  expect(next.players.map((p) => p.charm)).toEqual([
    { kind: "stride", room: 1 },
    { kind: "bastion", room: 1 },
  ]);
  expect(next.roadStop).toBeUndefined();
});

it("en una sala sin presagio solo un pasaje secreto aprobado abre la cripta", () => {
  const g = treasure(second(), 10);
  expect(g.roadStop?.discovery).toBeUndefined();
  const refused = settle(g);
  expect(refused.roadStop?.council?.kind).toBe("secret");
  expect(() => take(refused, "stride")).toThrow(unavailable);
  const passed = settle(g, true);
  expect(passed.roadStop?.discovery).toBe("crypt");
  expect(take(passed, "bastion").players[0].charm).toEqual({
    kind: "bastion",
    room: 2,
  });
});

it("la estrella descuenta dos monedas y carga hasta el máximo una sola vez", () => {
  const g = settle(treasure(second(), 11));
  expect(g.roadStop?.discovery).toBe("comet");
  const p = g.players[0];
  p.coins = 1;
  p.resource = 175;
  expect(() => take(g, "moon")).toThrow(unavailable);
  p.coins = 4;
  const next = reload(take(g, "moon"));
  expect(next.players[0]).toMatchObject({
    coins: 2,
    resource: 300,
    charm: { kind: "moon", room: 2 },
  });
  expect(() => take(next, "moon")).toThrow(invalid);
  p.resource = 50;
  expect(take(g, "bastion").players[0].resource).toBe(200);
});

it("el eclipse exige cien de recurso y limita el oro incluso al sustituir las botas", () => {
  const g = settle(treasure(second(), 12));
  expect(g.roadStop?.discovery).toBe("eclipse");
  const p = g.players[0];
  p.coins = 48;
  p.resource = 99;
  expect(() => take(g, "chalice")).toThrow(unavailable);
  p.resource = 200;
  const next = reload(take(g, "chalice"));
  expect(next.players[0]).toMatchObject({
    coins: 50,
    resource: 100,
    charm: { kind: "chalice", room: 2 },
  });
  expect(() => take(next, "stride")).toThrow(invalid);
  p.coins = 0;
  expect(take(g, "stride").players[0].coins).toBe(4);
});

it("rechaza una tirada fuera de rango, una sala imposible y reliquias ajenas o futuras", () => {
  expect(() => treasure(second(), 13)).toThrow(error("INVALID_ROLL"));
  const g = settle(treasure());
  const incompatible = error("INCOMPATIBLE_SAVE");
  for (const charm of [
    { kind: "moon", room: 1 },
    { kind: "stride", room: 2 },
  ] as const) {
    g.players[0].charm = charm;
    expect(() => reload(g)).toThrow(incompatible);
  }
  delete g.players[0].charm;
  g.roadStop!.discovery = "forge";
  expect(() => reload(g)).toThrow(incompatible);
});

it("las botas permiten un quinto paso y agravan las trampas", () => {
  const g = second();
  const plain = structuredClone(g);
  delete plain.players[0].charm;
  const fifth = planView(g, "warrior")!.options.find(
    ({ x, y }) => Math.abs(x - 1) + Math.abs(y - 3) === 5,
  )!;
  expect(() =>
    step(plain, { type: "PLAN_MOVE", ...fifth }, "warrior"),
  ).toThrow();
  expect(
    step(g, { type: "PLAN_MOVE", ...fifth }, "warrior").plan!.moves,
  ).toHaveLength(1);
  const trap = g.plan!.traps[0];
  const hp = (state: Game) =>
    advance(step(state, { type: "PLAN_MOVE", x: trap.x, y: trap.y }, "warrior"))
      .players[0].hp;
  expect(hp(g)).toBe(hp(plain) - 3);
});

function defend(initial: Game, move: boolean, dodge: boolean) {
  let g = structuredClone(initial);
  g.players[1].hp = 0;
  for (const e of g.enemies.slice(1)) e.hp = 0;
  Object.assign(g.enemies[0], { x: 2, y: 3 });
  if (move) {
    g.players[0].x = 0;
    g = step(g, { type: "PLAN_MOVE", x: 1, y: 3 }, "warrior");
  } else g = advance(g);
  g = step(g, { type: "PLAN_ATTACK", order: { kind: "pass" } }, "warrior");
  g = advance(g);
  expect(g.wheel?.kind).toBe("dodge");
  return step(
    g,
    { type: "STOP_WHEEL" },
    "warrior",
    dodge ? g.wheel!.startsAt : g.wheel!.endsAt,
  );
}

it("el escudo resta tres de daño solo si el héroe se quedó quieto", () => {
  const g = second("bastion");
  const plain = structuredClone(g);
  delete plain.players[0].charm;
  const hp = (state: Game, move: boolean) =>
    defend(state, move, false).players[0].hp;
  expect(hp(g, false)).toBe(hp(plain, false) + 3);
  expect(hp(g, true)).toBe(hp(plain, true));
});

it("la luna otorga recurso solo en un esquive exitoso", () => {
  const g = settle(treasure(second(), 11));
  g.players[0].coins = 2;
  const next = enter(take(g, "moon"));
  next.players[0].resource = 100;
  const plain = structuredClone(next);
  delete plain.players[0].charm;
  const resource = (state: Game, dodge: boolean) =>
    defend(state, false, dodge).players[0].resource;
  expect(resource(next, true)).toBe(resource(plain, true) + 50);
  expect(resource(next, false)).toBe(resource(plain, false));
});

it("el Consejo de un jefe guardado sin descubrimiento permite abrir la forja", () => {
  const throne = enter(settle(treasure(second())));
  const old = treasure(throne);
  delete old.roadStop!.discovery;
  delete old.players[0].charm;
  const passed = settle(reload(old), true);
  expect(passed.roadStop?.council).toMatchObject({
    kind: "secret",
    result: "passed",
  });
  expect(passed.roadStop?.discovery).toBe("forge");
  expect(reload(take(passed, "moon")).players[0].charm).toEqual({
    kind: "moon",
    room: 3,
  });
});

it.each([true, false])(
  "la forja aparece tras el jefe y el cáliz cura al matar en la etapa siguiente (estadísticas %s)",
  (stats) => {
    const throne = enter(settle(treasure(second())));
    const g = settle(treasure(throne));
    expect(g.roadStop?.discovery).toBe("forge");
    const next = enter(take(g, "chalice"));
    const p = next.players[0];
    if (!stats) delete p.battleStats;
    p.hp -= 9;
    const result = kill(reload(next));
    expect(result.enemies[0].hp).toBe(0);
    expect(result.players[0].hp).toBe(p.hp + 3);
    expect(result.events).toContainEqual(
      expect.objectContaining({ kind: "HEAL", actorId: "warrior", amount: 3 }),
    );
  },
);
