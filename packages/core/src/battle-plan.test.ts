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
  type BattleOrder,
  type ClassId,
  type Game,
} from "./index";
import { applyEffect } from "./status-effects";
import { focused } from "./passives";
import { nextOrder } from "./battle-plan";
import { captureFront } from "./battlefield";

function step(g: Game, id: string | null, action: Action, now = 1000) {
  const next = resolve(g, id, action, prototype, () => 1, now);
  const saved = JSON.parse(JSON.stringify(next)) as Game;
  validateStage(saved, prototype);
  validateCombat(saved, prototype);
  return saved;
}

function start(
  heroes: ClassId[] = ["archer", "mage"],
  challenge: "normal" | "hardcore" = "normal",
) {
  let g = createGame("tactical", "ABC234", prototype);
  enableDungeon(g, prototype, 1, challenge);
  g.tactical = true;
  for (const id of heroes) g = addPlayer(g, id, id, id, prototype);
  g = step(g, null, { type: "START" });
  // Ordenar el ataque al goblin requiere que quede a tiro desde la salida.
  const goblin = g.enemies.find((e) => e.id === "goblin")!;
  const tank = g.enemies.find((e) => e.x === 4 && e.y === 3)!;
  Object.assign(tank, { x: goblin.x, y: goblin.y });
  Object.assign(goblin, { x: 4, y: 3 });
  g.plan!.front = captureFront(g);
  return g;
}

const move = (g: Game, id: string, x: number, y: number) =>
  step(g, id, { type: "PLAN_MOVE", x, y });
const order = (g: Game, id: string, intent: BattleOrder) =>
  step(g, id, { type: "PLAN_ATTACK", order: intent });
const advance = (g: Game) => step(g, null, { type: "ADVANCE_PLAN" });
const stop = (g: Game) =>
  step(g, g.wheel!.playerId, { type: "STOP_WHEEL" }, g.wheel!.startsAt);
const basic = { kind: "attack", targetId: "goblin", ability: "basic" } as const;

it("calcula la puntería de la arquera según su propio desplazamiento", () => {
  const initial = start(["mage", "archer"]);
  const still = advance(initial);
  expect(focused(still, still.players[1])).toBe(true);
  const moved = advance(move(initial, "archer", 1, 4));
  expect(focused(moved, moved.players[1])).toBe(false);
  const active = advance(advance(order(moved, "mage", { kind: "pass" })));
  expect(active.activePlayerId).toBe("archer");
  expect(focused(active, active.players[1])).toBe(false);
});

it("rechaza la orden guardada sin recurso y evita redirigir un ataque impagable", () => {
  const g = advance(
    order(advance(start()), "archer", { ...basic, ability: "special" }),
  );
  g.players[0].resource = 0;
  expect(() => validateCombat(g, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
  expect(nextOrder(g, prototype)).toEqual({ type: "END_TURN" });
});

it("reserva en paralelo sin mover al primer héroe ni admitir atajos", () => {
  const initial = start();
  const g = move(initial, "mage", 3, 3);
  expect(g.players).toEqual(initial.players);
  expect(planView(g, "mage")!.ready).toEqual(["mage"]);
  expect(planView(g, "archer")!.options).not.toContainEqual({ x: 3, y: 3 });
  expect(() => move(g, "archer", 3, 3)).toThrow();
  expect(() => move(g, "mage", 2, 4)).toThrow();
  expect(() => move(g, "archer", 4, 3)).toThrow();
  expect(() => move(g, "archer", 7, 0)).toThrow();
  expect(() => move(g, "archer", 2, 4)).toThrow();
  expect(() => order(g, "mage", basic)).toThrow();
  for (const action of [
    { type: "END_TURN" },
    { type: "ADVANCE_PLAN" },
    { type: "ROLL_MOVEMENT" },
    { type: "ATTACK", targetId: basic.targetId },
  ] as const)
    expect(() => step(g, "archer", action)).toThrow();
  const attack = move(g, "archer", 1, 3);
  expect(attack.plan!.step).toBe("attack");
  expect(attack.players[1]).toMatchObject({ x: 3, y: 3 });
  expect(() => move(attack, "mage", 3, 3)).toThrow();
  expect(() => order(attack, "mage", { ...basic, targetId: "wisp" })).toThrow();
  expect(() =>
    order(attack, "mage", { ...basic, ability: "ultimate" }),
  ).toThrow();
  expect(() =>
    order(attack, "mage", { kind: "paladin", ability: "special" }),
  ).toThrow();
  expect(attack.plan!.orders).toEqual([]);
});

it("limita las raíces a permanecer en la casilla y congela las reservas durante la pausa", () => {
  const g = start();
  applyEffect(g.players[0], "root", "cursed-willow");
  expect(planView(g, "archer")!.options).toEqual([{ x: 1, y: 3 }]);
  expect(() => move(g, "archer", 1, 4)).toThrow();
  const chosen = move(g, "mage", 3, 4);
  chosen.turnDeadlineAt = 21000;
  const paused = step(chosen, null, { type: "PAUSE" }, 4500);
  expect(() => advance(paused)).toThrow();
  expect(() => move(paused, "archer", 1, 3)).toThrow();
  const resumed = step(paused, null, { type: "RESUME" }, 6500);
  expect(resumed.turnDeadlineAt).toBe(23000);
  expect(resumed.plan).toEqual(chosen.plan);
  const timeout = advance(resumed);
  expect(timeout.players[0]).toMatchObject({ x: 1, y: 3 });
  expect(timeout.players[1]).toMatchObject({ x: 3, y: 4 });
  expect(advance(timeout).plan!.orders).toContainEqual({
    playerId: "archer",
    order: basic,
  });
});

it("una trampa de destino permanece oculta y no se repite al volver a pisarla", () => {
  let g = start();
  const trap = { x: 2, y: 3 };
  expect(g.plan!.traps).toContainEqual(trap);
  for (const id of [null, "archer", "mage"])
    expect(planView(g, id)).not.toHaveProperty("traps");
  expect(planView(g, "archer")!.options).toContainEqual(trap);
  // Mantener un solo enemigo lejos permite volver a la misma casilla.
  for (const enemy of g.enemies) if (enemy.id !== "goblin-archer") enemy.hp = 0;
  const before = g.players[0].hp;
  for (const x of [2, 1, 2]) {
    const waiting = move(g, "archer", x, 3);
    expect(waiting.players[0].hp).toBe(g.players[0].hp);
    g = advance(waiting);
    expect(planView(g, null)!.sprung).toEqual([trap]);
    expect(g.plan!.traps).not.toContainEqual(trap);
    g = order(order(g, "archer", { kind: "pass" }), "mage", { kind: "pass" });
    for (let i = 0; g.plan!.step === "resolve" && i < 10; i++)
      g = g.wheel ? stop(g) : advance(g);
    expect(g.plan!.step).toBe("position");
  }
  const traps = g.events.filter((event) => event.kind === "TRAP");
  expect(traps).toHaveLength(1);
  expect(traps[0]).toMatchObject({ targetId: "archer", amount: 20 });
  expect(before - g.players[0].hp).toBeGreaterThanOrEqual(20);
});

it("la baja de una trampa cierra Hardcore sin esperar órdenes ni atacar", () => {
  const g = start(["archer", "mage"], "hardcore");
  g.players[0].hp = 1;
  const lost = advance(move(g, "archer", 2, 3));
  expect(lost.status).toBe("LOST");
  expect(lost.plan).toBeUndefined();
  expect(lost.activePlayerId).toBeNull();
  expect(lost.players[1].hp).toBeGreaterThan(0);
  expect(() => advance(lost)).toThrow();
});

it("un caído por trampa se puede revivir sin concederle una orden extra", () => {
  const g = start();
  g.players[1].hp = 1;
  const attack = advance(move(g, "mage", 2, 3));
  expect(attack.players[1].hp).toBe(0);
  expect(() => order(attack, "mage", { kind: "pass" })).toThrow();
  const queued = order(attack, "archer", { kind: "revive", targetId: "mage" });
  expect(queued.plan!.step).toBe("resolve");
  expect(queued.plan!.orders).toContainEqual({
    playerId: "mage",
    order: { kind: "pass" },
  });
  const revived = advance(queued);
  expect(revived.players[1].hp).toBeGreaterThan(0);
  const over = advance(advance(revived));
  expect(over.wheel?.kind).not.toBe("attack");
  expect(over.events.filter((e) => e.kind === "REVIVE")).toHaveLength(1);
});

it("respeta los asientos al disparar y reasigna el blanco eliminado sin repetir el ataque", () => {
  const g = start();
  g.enemies[0].hp = 1;
  // El mago necesita un segundo blanco al alcance desde (3,3).
  Object.assign(g.enemies[1], { x: 4, y: 4 });
  g.plan!.front = captureFront(g);
  const attack = advance(move(g, "mage", 3, 3));
  const waiting = order(attack, "mage", basic);
  expect(planView(waiting, "mage")!.order).toEqual(basic);
  for (const id of [null, "archer"])
    expect(planView(waiting, id)).not.toHaveProperty("order");
  expect(() => order(waiting, "mage", { kind: "pass" })).toThrow();
  const queued = order(waiting, "archer", basic);
  expect(queued.plan!.step).toBe("resolve");
  expect(queued.wheel).toBeUndefined();
  const incomplete = structuredClone(queued);
  incomplete.plan!.orders.pop();
  expect(() => validateCombat(incomplete, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
  const arrow = advance(queued);
  expect(arrow.wheel).toMatchObject({ playerId: "archer", enemyId: "goblin" });
  const altered = structuredClone(arrow);
  altered.plan!.orders.find((o) => o.playerId === "archer")!.order = {
    kind: "pass",
  };
  expect(() => validateCombat(altered, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
  expect(() => advance(arrow)).toThrow();
  expect(() => step(arrow, "mage", { type: "STOP_WHEEL" }, 2000)).toThrow();
  const hit = stop(arrow);
  expect(hit.enemies[0].hp).toBe(0);
  const mage = advance(advance(hit));
  expect(mage.wheel).toMatchObject({ playerId: "mage", kind: "attack" });
  expect(mage.wheel!.enemyId).not.toBe("goblin");
  expect(
    mage.events.filter((e) => e.kind === "ATTACK" && e.actorId === "archer"),
  ).toHaveLength(1);
});

it("ejecuta la protección antes del siguiente ataque y cobra una sola vez", () => {
  const startGame = start(["paladin", "archer"]);
  const both = advance(move(startGame, "archer", 1, 4));
  const queued = order(order(both, "archer", { kind: "pass" }), "paladin", {
    kind: "paladin",
    ability: "special",
  });
  expect(queued.players[0].resource).toBe(startGame.players[0].resource);
  const shield = advance(queued);
  expect(shield.wheel).toBeUndefined();
  expect(shield.players.map((p) => p.consecratedBuff?.percent)).toEqual([
    75, 25,
  ]);
  const next = advance(shield);
  expect(next.players[0].resource).toBe(
    startGame.players[0].resource - prototype.resource.specialCost,
  );
  expect(
    next.events.filter((e) => e.kind === "CONSECRATED_IMPACT"),
  ).toHaveLength(1);
});

it("seis controles en orden inverso cierran una ronda con ataques y esquives sin duplicarlos", () => {
  const initial = start([
    "archer",
    "mage",
    "warrior",
    "paladin",
    "bard",
    "druid",
  ]);
  let g = initial;
  for (const p of [...g.players].reverse())
    g = move(g, p.id, p.id === "mage" ? 3 : p.x, p.y);
  expect(g.plan!.step).toBe("attack");
  for (const p of [...g.players].reverse())
    g = order(
      g,
      p.id,
      p.id === "archer" || p.id === "mage" ? basic : { kind: "pass" },
    );
  const wheels: string[] = [];
  const defenders = new Set<string>();
  for (let i = 0; i < 45 && g.round === 1; i++) {
    if (!g.wheel) {
      g = advance(g);
      continue;
    }
    const { kind, playerId, enemyId } = g.wheel;
    if (kind === "attack") wheels.push(playerId);
    else {
      expect(defenders.has(enemyId)).toBe(false);
      defenders.add(enemyId);
    }
    g = stop(g);
  }
  expect(wheels).toEqual(["archer", "mage"]);
  expect(defenders.size).toBeGreaterThan(0);
  expect(g.round).toBe(2);
  expect(g.plan).toMatchObject({
    step: "position",
    orders: [],
    moves: [],
    since: g.revision,
  });
  expect(g.plan!.traps).toEqual(initial.plan!.traps);
});

it("rechaza el guardado si se altera la etapa, las reservas o las trampas", () => {
  const g = move(start(), "archer", 1, 3);
  for (const changes of [
    { since: g.revision + 1 },
    { moves: [...g.plan!.moves, ...g.plan!.moves] },
    { moves: [{ playerId: "mage", x: 4, y: 3 }] },
    { usedPotions: ["intruso"] },
    { traps: g.plan!.traps.slice(1) },
    { traps: g.plan!.traps.map(() => g.plan!.traps[0]) },
    { step: "attack" as const },
  ]) {
    const edited = { ...g, plan: { ...g.plan!, ...changes } };
    expect(() => validateCombat(edited, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  }
  expect(() => validateCombat({ ...g, plan: undefined }, prototype)).toThrow();
  expect(() =>
    validateCombat({ ...g, tactical: undefined }, prototype),
  ).toThrow();
});
