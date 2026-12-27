import { randomUUID } from "node:crypto";
import { attackPreview } from "@umbral/core";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  commandSchema,
  gameViewSchema,
  planDurationMs,
  type Session,
} from "@umbral/protocol";

process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://umbral:umbral_local@127.0.0.1:5434/umbral_test";
if (!new URL(process.env.DATABASE_URL).pathname.endsWith("_test"))
  throw new Error("La base de pruebas debe terminar en _test");
const { pool, validateSave } = await import("../src/persistence/database");
const { migrate } = await import("../src/persistence/migrate");
const api = await import("../src/application/campaigns");
const created: string[] = [];
beforeAll(migrate);
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  for (const table of [
    "command_receipts",
    "campaign_events",
    "sessions",
    "campaign_players",
    "campaigns",
  ]) {
    const id = table === "campaigns" ? "id" : "campaign_id";
    await pool.query(`DELETE FROM ${table} WHERE ${id}=ANY($1::uuid[])`, [
      created,
    ]);
  }
  await pool.end();
});

const request = (expectedRevision: number, action: object) => ({
  commandId: randomUUID(),
  expectedRevision,
  action,
});
const move = ({ x, y }: { x: number; y: number }) => ({
  type: "PLAN_MOVE",
  x,
  y,
});
const pass = { type: "PLAN_ATTACK", order: { kind: "pass" } };
const start = 123000;

async function table() {
  const host = (await api.createCampaign({ dungeon: true, tactical: true }))
    .session;
  const { campaignId, code } = host;
  created.push(campaignId);
  const a = (await api.joinCampaign({ code, classId: "archer", name: "Sol" }))
    .session;
  const b = (await api.joinCampaign({ code, classId: "mage", name: "Luna" }))
    .session;
  const players = [a.playerId!, b.playerId!];
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);
  const read = () => api.readGame(campaignId);
  const send = (s: Session, cmd: ReturnType<typeof request>) =>
    api.execute(s.token, cmd, players);
  const tick = () => api.tickTurn(campaignId);
  const view = async (s: Session) =>
    gameViewSchema.parse(
      api.projectView(
        await read(),
        await api.authenticate(s.token),
        players,
        "goblin",
      ),
    );
  expect((await view(host)).tactical).toBe(true);
  await send(host, request(2, { type: "START" }));
  return { host, a, b, read, clock, tick, view, send };
}

async function vault(
  read: () => ReturnType<typeof api.readGame>,
  kind: "merchant" | "raven" | "alchemist" = "merchant",
) {
  const game = await read();
  // Fixture de tesoro en una campaña exclusiva de la base de prueba.
  delete game.plan;
  game.activePlayerId = null;
  game.turnDeadlineAt = null;
  game.turnRemainingMs = 0;
  game.dungeon!.treasure = true;
  for (const enemy of game.enemies) enemy.hp = 0;
  game.roadStop = { kind, deals: [], discovery: "crypt" };
  validateSave(game);
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  return game;
}

it.each([
  ["raven", "toss"],
  ["alchemist", "blaze"],
] as const)(
  "recupera el recibo de %s sin repetir el cobro ni el premio",
  async (kind, choice) => {
    const { host, a, b, read, view, send } = await table();
    const game = await vault(read, kind);
    await send(
      a,
      request(game.revision, { type: "OPEN_TREASURE", potion: null }),
    );
    const current = await read();
    const action = { type: "ROAD_DEAL", choice };
    const command = request(current.revision, action);
    await expect(send(host, command)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const [receipt, retry] = await Promise.all([
      send(a, command),
      send(a, command),
    ]);
    expect(retry).toEqual(receipt);
    const done = await read();
    expect(done.revision).toBe(current.revision + 1);
    expect(done.roadStop!.deals).toEqual([
      { playerId: a.playerId, choice, result: expect.any(String) },
    ]);
    expect(done.players[1]).toEqual(current.players[1]);
    if (kind === "raven") expect([1, 4]).toContain(done.players[0].coins);
    else
      expect(done.players[0]).toMatchObject({
        resource: current.players[0].resource - 100,
        boon: "might",
      });
    const { discovery, ...publicStop } = done.roadStop!;
    expect(discovery).toBe("crypt");
    expect((await view(b)).roadStop).toEqual(publicStop);
    await expect(send(a, request(done.revision, action))).rejects.toMatchObject(
      { code: "STOP_USED" },
    );
    expect(await send(a, command)).toEqual(receipt);
    expect(await read()).toEqual(done);
  },
);

it("entrega una sola instancia y conserva los saldos ante reintentos y competencias", async () => {
  const { host, a, b, read, view, send } = await table();
  const game = await vault(read);
  const [sender, receiver] = game.players;
  const itemId = sender.potions[0]!;
  const gift = request(game.revision, {
    type: "TRANSFER_ITEM",
    targetId: receiver.id,
    itemId,
  });
  await expect(send(host, gift)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(
    send(b, request(game.revision, { ...gift.action, targetId: sender.id })),
  ).rejects.toMatchObject({ code: "INVALID_ITEM" });
  expect(await read()).toEqual(game);
  const [receipt, retry] = await Promise.all([send(a, gift), send(a, gift)]);
  expect(receipt).toEqual(retry);
  expect(receipt.events.filter((e) => e.kind === "ITEM_TRANSFER")).toEqual([
    expect.objectContaining({
      actorId: sender.id,
      targetId: receiver.id,
      itemId,
    }),
  ]);
  const after = await read();
  expect(after.revision).toBe(game.revision + 1);
  expect(after.items[itemId]).toMatchObject({
    ownerId: receiver.id,
    originId: sender.id,
  });
  expect(after.players[0].potions).not.toContain(itemId);
  expect(
    (await view(b)).players[1].potions.filter((id) => id === itemId),
  ).toHaveLength(1);
  await send(
    a,
    request(after.revision, { type: "OPEN_TREASURE", potion: null }),
  );
  const before = await read();
  const amount = before.players[0].coins!;
  expect(amount).toBeGreaterThan(0);
  const action = { type: "TRANSFER_COINS", targetId: receiver.id, amount };
  const attempts = [
    request(before.revision, action),
    request(before.revision, action),
  ];
  const results = await Promise.allSettled(attempts.map((cmd) => send(a, cmd)));
  const index = results.findIndex((r) => r.status === "fulfilled");
  expect(index).toBeGreaterThanOrEqual(0);
  expect(results[1 - index]).toMatchObject({
    status: "rejected",
    reason: { code: "STALE_REVISION" },
  });
  const coins = await send(a, attempts[index]);
  expect(coins.events.filter((e) => e.kind === "COIN_TRANSFER")).toHaveLength(
    1,
  );
  expect(await send(a, gift)).toEqual(receipt);
  const end = await read();
  expect(end.players.map((p) => p.coins)).toEqual([
    0,
    (receiver.coins ?? 0) + amount,
  ]);
  expect(end.revision).toBe(before.revision + 1);
  await expect(send(a, request(end.revision, action))).rejects.toMatchObject({
    code: "NO_COINS",
  });
  expect(await read()).toEqual(end);
});

it("recupera el resumen solo en mesa después de cerrar la ronda sin repetir el apoyo", async () => {
  const { host, a, b, read, view, send, clock, tick } = await table();
  const g = await read();
  await send(a, request(g.revision, move(g.players[0])));
  await send(b, request(g.revision, move(g.players[1])));
  const attack = await read();
  const boost = request(attack.revision, {
    type: "PLAN_ATTACK",
    order: { kind: "assist", mode: "boost", targetId: b.playerId },
  });
  const receipt = await send(a, boost);
  await send(b, request(attack.revision, pass));
  await tick();
  const partial = await read();
  expect(partial.plan?.tally?.heroes[0].assists).toBe(1);
  for (const session of [host, a, b]) {
    const v = await view(session);
    expect(v.plan).not.toHaveProperty("tally");
    expect(v).not.toHaveProperty("roundSummary");
  }
  let current = partial;
  for (
    let i = 0;
    i < 35 && (current.round === 1 || !current.turnDeadlineAt);
    i++
  ) {
    clock.mockReturnValue(current.turnDeadlineAt ?? current.animationUntil!);
    await tick();
    current = await read();
  }
  expect(current.round).toBe(2);
  expect(current.roundSummary).toMatchObject({
    round: 1,
    heroes: [
      { playerId: a.playerId, assists: 1 },
      { playerId: b.playerId, assists: 0 },
    ],
  });
  expect((await view(host)).roundSummary).toEqual(current.roundSummary);
  expect((await view(b)).roundSummary).toBeUndefined();
  expect(await send(a, boost)).toEqual(receipt);
  expect(await read()).toEqual(current);
  const altered = structuredClone(current);
  altered.roundSummary!.heroes[0].damageDealt = 1_000_000;
  expect(() => validateSave(altered)).toThrow();
  altered.roundSummary!.heroes[0].damageDealt = -1;
  expect(() => validateSave(altered)).toThrow();
  const pending = structuredClone(current);
  pending.animationPending = true;
  expect(
    api.projectView(pending, await api.authenticate(host.token), [], null),
  ).not.toHaveProperty("roundSummary");
});

it("solo la mesa confirma una ausencia real y el reintento recupera el mismo cofre", async () => {
  const { host, a, b, read, view, send } = await table();
  const game = await vault(read);
  const action = { type: "READY_ABSENT", playerId: b.playerId };
  const cmd = request(game.revision, action);
  const present = [a.playerId!];
  expect(
    commandSchema.safeParse({ ...cmd, action: { ...action, accept: true } })
      .success,
  ).toBe(false);
  expect(
    commandSchema.safeParse({ ...cmd, action: { ...action, playerId: "" } })
      .success,
  ).toBe(false);
  await expect(api.execute(a.token, cmd, present)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await expect(api.execute(host.token, cmd, [])).rejects.toMatchObject({
    code: "PLAYER_OFFLINE",
  });
  await expect(
    api.execute(host.token, cmd, () => [...present, b.playerId!]),
  ).rejects.toMatchObject({ code: "PLAYER_ONLINE" });
  await expect(
    api.execute(
      host.token,
      request(game.revision, { ...action, playerId: randomUUID() }),
      present,
    ),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect((await read()).revision).toBe(game.revision);
  const receipts = await Promise.all([
    api.execute(host.token, cmd, present),
    api.execute(host.token, cmd, present),
  ]);
  expect(receipts[0]).toEqual(receipts[1]);
  expect(
    receipts[0].events.filter((e) => e.kind === "CHEST_OPEN"),
  ).toHaveLength(1);
  const current = await view(b);
  expect(current.dungeon).toMatchObject({
    claimed: [b.playerId],
    ready: [b.playerId],
    absent: [b.playerId],
  });
  expect(current.roadStop?.council?.votes).toEqual([
    { playerId: b.playerId, accept: false },
  ]);
  expect(current.players[1].potions).toEqual(game.players[1].potions);
  expect(current.revision).toBe(game.revision + 1);
  await expect(
    api.execute(host.token, request(current.revision, action), present),
  ).rejects.toMatchObject({ code: "WRONG_PHASE" });
  await expect(
    api.execute(
      host.token,
      { ...cmd, action: { ...action, playerId: a.playerId } },
      present,
    ),
  ).rejects.toMatchObject({ code: "COMMAND_REUSED" });
  await send(
    a,
    request(current.revision, { type: "OPEN_TREASURE", potion: null }),
  );
  await send(a, request((await read()).revision, { type: "READY_ROOM" }));
  const next = await read();
  expect(next.dungeon).toMatchObject({ room: 2, treasure: false, ready: [] });
  expect(next.dungeon?.absent).toBeUndefined();
  expect(next.plan?.step).toBe("position");
  expect(await send(host, cmd)).toEqual(receipts[0]);
  expect((await read()).revision).toBe(next.revision);
});

it("reserva los pasajes hasta cerrar el Consejo y confirma cada reliquia una vez", async () => {
  const { host, a, b, read, view, send } = await table();
  await vault(read);
  const open = { type: "OPEN_TREASURE", potion: null };
  const vote = { type: "ROAD_VOTE", accept: false };
  for (const s of [a, b]) {
    await send(s, request((await read()).revision, open));
    for (const viewer of [a, b, host])
      expect((await view(viewer)).roadStop).not.toHaveProperty("discovery");
    await send(s, request((await read()).revision, vote));
  }
  const current = await view(host);
  expect(current.roadStop?.discovery).toBe("crypt");
  const cmd = request(current.revision, { type: "TAKE_CHARM", kind: "stride" });
  expect(commandSchema.parse(cmd)).toEqual(cmd);
  expect(
    commandSchema.safeParse(
      request(current.revision, { ...cmd.action, playerId: b.playerId }),
    ).success,
  ).toBe(false);
  await expect(send(host, cmd)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const [receipt] = await Promise.all([
    send(a, cmd),
    send(b, request(current.revision, { type: "TAKE_CHARM", kind: "bastion" })),
  ]);
  const after = await read();
  expect(after.players.map((p) => p.charm?.kind)).toEqual([
    "stride",
    "bastion",
  ]);
  expect((await view(a)).players[0].charm).toEqual({ kind: "stride", room: 1 });
  expect(await send(a, cmd)).toEqual(receipt);
  await expect(
    send(a, request(after.revision, cmd.action)),
  ).rejects.toMatchObject({ code: "INVALID_CHARM" });
  expect(await read()).toEqual(after);
  after.players[0].charm!.room = 2;
  expect(() => validateSave(after)).toThrow();
});

it("preserva el plazo, el secreto de las trampas y las órdenes al confirmar en paralelo", async () => {
  const { host, a, b, read, clock, tick, view, send } = await table();
  const initial = await read();
  expect(initial.turnDeadlineAt).toBe(start + planDurationMs);
  expect(initial.plan!.traps.length).toBeGreaterThan(0);
  for (const s of [a, b, host]) {
    const v = await view(s);
    expect(v.dungeon).not.toHaveProperty("encounterSeed");
    expect(v.dangerTiles).toEqual([]);
    expect(v.plan).not.toHaveProperty("traps");
    expect(v.plan).not.toHaveProperty("orders");
    expect(v.selectedTarget).toBeNull();
  }
  const [one, two] = initial.players;
  const m = request(initial.revision, move(one));
  clock.mockReturnValue(start + 3100);
  const receipt = await send(a, m);
  const partial = await read();
  expect(partial.turnDeadlineAt).toBe(initial.turnDeadlineAt);
  expect(partial.plan!.traps).toEqual(initial.plan!.traps);
  expect(partial.dungeon?.encounterSeed).toBe(initial.dungeon?.encounterSeed);
  expect(partial.enemies).toEqual(initial.enemies);
  await expect(
    send(a, request(initial.revision, move(one))),
  ).rejects.toMatchObject({ code: "ALREADY_PLANNED" });
  await expect(
    send(b, request(initial.revision - 1, move(two))),
  ).rejects.toMatchObject({ code: "STALE_REVISION" });
  await send(b, request(initial.revision, move(two)));
  const attack = await read();
  expect(attack.plan!.step).toBe("attack");
  expect(attack.turnDeadlineAt).toBe(start + 3100 + planDurationMs);
  expect(await send(a, m)).toEqual(receipt);
  await expect(send(a, request(partial.revision, pass))).rejects.toMatchObject({
    code: "STALE_REVISION",
  });
  await expect(
    send(host, request(attack.revision, pass)),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(
    commandSchema.safeParse(request(attack.revision, { type: "ADVANCE_PLAN" }))
      .success,
  ).toBe(false);
  const order = {
    kind: "attack",
    ability: "basic",
    targetId: attack.enemies.find((e) => attackPreview(attack, one, e).valid)!
      .id,
  };
  const fire = request(attack.revision, { type: "PLAN_ATTACK", order });
  const first = await send(a, fire);
  expect((await view(a)).plan!.order).toEqual(order);
  for (const s of [host, b])
    expect((await view(s)).plan).not.toHaveProperty("order");
  const finish = request(attack.revision, pass);
  const [left, right] = await Promise.all([send(b, finish), send(b, finish)]);
  expect(left).toEqual(right);
  const queued = await read();
  expect(queued.revision).toBe(attack.revision + 2);
  expect(queued.plan!.step).toBe("resolve");
  await Promise.all([tick(), tick()]);
  const opened = await read();
  expect(opened.revision).toBe(queued.revision + 1);
  expect(opened.wheel).toMatchObject({
    kind: "attack",
    playerId: a.playerId,
    enemyId: order.targetId,
  });
  expect(await send(a, fire)).toEqual(first);
  expect(await read()).toEqual(opened);
  const forged = structuredClone(opened);
  forged.plan!.since = forged.revision + 1;
  expect(() => validateSave(forged)).toThrow();
  clock.mockReturnValue(opened.wheel!.endsAt);
  await tick();
  const strike = await read();
  expect(strike.wheel).toBeUndefined();
  expect(strike.animationPending).toBe(true);
  expect(strike.turnDeadlineAt).toBeNull();
  clock.mockReturnValue(strike.animationUntil! - 1);
  expect(await tick()).toBe(false);
  clock.mockReturnValue(strike.animationUntil!);
  expect(await tick()).toBe(true);
  expect((await read()).revision).toBe(strike.revision + 1);
});

it("derriba una sola vez, conserva el frente y mantiene la elección privada", async () => {
  const { host, a, b, send, read, view, tick, clock } = await table();
  const g = await read();
  const wall = { x: 4, y: 0 };
  const order = { kind: "break", ...wall };
  const initial = await view(host);
  expect(initial.field?.threats).toHaveLength(g.enemies.length);
  expect(initial.plan).not.toHaveProperty("front");
  await send(a, request(g.revision, move({ x: 3, y: 1 })));
  expect((await view(b)).field).toEqual(initial.field);
  await send(b, request(g.revision, move(g.players[1])));
  const moved = await read();
  if (moved.animationUntil) {
    clock.mockReturnValue(moved.animationUntil);
    await tick();
  }
  const current = await view(a);
  expect(
    current.field!.options.find((o) => o.playerId === a.playerId)?.walls,
  ).toContainEqual(wall);
  const cmd = request(current.revision, { type: "PLAN_ATTACK", order });
  expect(commandSchema.parse(cmd)).toEqual(cmd);
  expect(
    commandSchema.safeParse(
      request(current.revision, {
        type: "PLAN_ATTACK",
        order: { ...order, playerId: b.playerId },
      }),
    ).success,
  ).toBe(false);
  await expect(
    send(b, request(current.revision, { type: "PLAN_ATTACK", order })),
  ).rejects.toMatchObject({ code: "INVALID_TARGET" });
  const receipt = await send(a, cmd);
  expect((await view(a)).plan?.order).toEqual(order);
  expect((await view(host)).plan?.order).toBeUndefined();
  expect((await view(b)).field).toEqual(current.field);
  await send(b, request(current.revision, pass));
  await tick();
  const changed = await read();
  expect(changed.plan?.front).toEqual(g.plan?.front);
  expect(changed.animationPending).toBe(true);
  expect(changed.map.walls).not.toContainEqual(wall);
  expect(changed.dungeon?.broken).toEqual([wall]);
  expect((await view(host)).field?.rubble).toEqual([wall]);
  expect(changed.events.filter((e) => e.kind === "WALL_BREAK")).toMatchObject([
    { actorId: a.playerId, path: [wall] },
  ]);
  expect(await send(a, cmd)).toEqual(receipt);
  expect(await read()).toEqual(changed);
  const forged = structuredClone(changed);
  forged.dungeon!.broken = [{ x: 1, y: 1 }];
  expect(() => validateSave(forged)).toThrow();
  const missing = structuredClone(changed);
  missing.plan!.front!.pop();
  expect(() => validateSave(missing)).toThrow();
});

it("dos conexiones no pueden reservar la misma casilla ni alterar una reserva confirmada", async () => {
  const { a, b, send, read, view } = await table();
  const g = await read();
  const options = (await view(b)).plan!.options;
  const cell = (await view(a)).plan!.options.find((p) =>
    options.some((q) => q.x === p.x && q.y === p.y),
  );
  expect(cell).toBeDefined();
  const claims = await Promise.allSettled(
    [a, b].map((s) => send(s, request(g.revision, move(cell!)))),
  );
  expect(claims.filter((c) => c.status === "fulfilled")).toHaveLength(1);
  expect(claims.find((c) => c.status === "rejected")).toMatchObject({
    reason: { code: "BLOCKED_PATH" },
  });
  const reserved = await read();
  expect(reserved.plan!.moves).toHaveLength(1);
  expect(reserved.revision).toBe(g.revision + 1);
});

it("la pausa conserva el saldo de etapa y los vencimientos desbloquean la mesa sin los teléfonos", async () => {
  const { host, send, read, tick, clock } = await table();
  clock.mockReturnValue(start + 4000);
  await send(host, request((await read()).revision, { type: "PAUSE" }));
  const paused = await read();
  expect(paused.turnRemainingMs).toBe(planDurationMs - 4000);
  clock.mockReturnValue(start + 90000);
  expect(await tick()).toBe(false);
  await send(host, request(paused.revision, { type: "RESUME" }));
  const resumed = await read();
  expect(resumed.turnDeadlineAt).toBe(start + 90000 + planDurationMs - 4000);
  clock.mockReturnValue(resumed.turnDeadlineAt!);
  await tick();
  const attack = await read();
  expect(attack.plan!.step).toBe("attack");
  expect(attack.turnDeadlineAt).toBe(resumed.turnDeadlineAt! + planDurationMs);
  clock.mockReturnValue(attack.turnDeadlineAt!);
  await tick();
  let g = await read();
  expect(g.plan!.step).toBe("resolve");
  for (let i = 0; i < 30 && (g.round === 1 || !g.turnDeadlineAt); i++) {
    clock.mockReturnValue(g.turnDeadlineAt ?? g.animationUntil!);
    await tick();
    g = await read();
  }
  expect(g.round).toBe(2);
  expect(g.plan!.step).toBe("position");
  expect(g.turnRemainingMs).toBe(planDurationMs);
  expect(g.turnDeadlineAt).toBe(Date.now() + planDurationMs);
});
