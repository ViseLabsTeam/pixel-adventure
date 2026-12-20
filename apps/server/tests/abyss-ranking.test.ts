import { resolve, planView, type Game } from "@umbral/core";
import { prototype } from "@umbral/content/prototype";
import { randomUUID } from "node:crypto";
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
const { pool, validateSave, transaction, writeGame } = await import(
  "../src/persistence/database"
);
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
const ready = { type: "READY_ROOM" };
const options = {
  dungeon: true,
  tactical: true,
  abyss: true,
  challenge: "hardcore",
};

async function setup() {
  const { session: host } = await api.createCampaign(options);
  const { campaignId, code } = host;
  created.push(campaignId);
  const a = (await api.joinCampaign({ code, name: "Sol", classId: "archer" }))
    .session;
  const b = (await api.joinCampaign({ code, name: "Luna", classId: "mage" }))
    .session;
  const ids = [a.playerId!, b.playerId!];
  const clock = vi.spyOn(Date, "now").mockReturnValue(123000);
  const read = () => api.readGame(campaignId);
  const send = (s: Session, cmd: ReturnType<typeof request>) =>
    api.execute(s.token, cmd, ids);
  const view = async (s: Session) =>
    gameViewSchema.parse(
      api.projectView(await read(), await api.authenticate(s.token), ids, null),
    );
  const count = async () =>
    (
      await pool.query(
        "SELECT revision FROM abyss_results WHERE campaign_id=$1",
        [campaignId],
      )
    ).rowCount;
  // Se omiten las peleas intermedias, manteniendo el guardado real y sus validaciones.
  const camp = async () => {
    const g = await read();
    delete g.plan;
    delete g.bossIntroUntil;
    delete g.dungeon!.variant;
    g.activePlayerId = null;
    g.turnDeadlineAt = null;
    g.turnRemainingMs = 0;
    g.animationUntil = 0;
    g.dungeon!.treasure = true;
    g.dungeon!.claimed = ids;
    for (const e of g.enemies) e.hp = 0;
    for (const p of g.players) p.coins = 6;
    await fixture(g);
    return g.revision;
  };
  const next = async (rev: number) => {
    const cmd = request(rev, ready);
    const [receipt] = await Promise.all([
      send(a, cmd),
      send(b, request(rev, ready)),
    ]);
    expect(await send(a, cmd)).toEqual(receipt);
    return read();
  };
  await send(host, request(2, { type: "START" }));
  return { host, a, b, view, camp, next, read, clock, send, count, campaignId };
}
async function fixture(g: Game) {
  validateSave(g);
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
}
async function trap(g: Game) {
  const hero = g.players[0];
  hero.hp = 1;
  const target = planView(g, hero.id)!.options.find(
    (p) =>
      p.x >= 2 && p.x < g.map.width - 1 && (hero.x !== p.x || hero.y !== p.y),
  )!;
  const traps = g.plan!.traps;
  if (!traps.some((p) => p.x === target.x && p.y === target.y))
    traps[0] = target;
  await fixture(g);
  return request(g.revision, { type: "PLAN_MOVE", x: target.x, y: target.y });
}
it("reserva la clasificación para sesiones del Abismo y rechaza formatos de campaña inválidos", async () => {
  await expect(api.abyssRanking("")).rejects.toMatchObject({
    code: "UNAUTHORIZED",
  });
  for (const input of [
    { abyss: true },
    { ...options, stage: 2 },
    { ...options, tactical: false },
    { ...options, abyss: { wave: 51 } },
  ]) {
    await expect(api.createCampaign(input)).rejects.toThrow();
  }
  const { session } = await api.createCampaign({
    dungeon: true,
    tactical: true,
  });
  created.push(session.campaignId);
  await expect(api.abyssRanking(session.token)).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
});
it("preserva la oleada al reconectar, permite compras y votos simultáneos y aplica una sola maldición", async () => {
  const { host, a, b, view, camp, next, read, send, count } = await setup();
  const initial = await read();
  expect((await view(a)).abyss?.wave).toBe(1);
  expect((await view(host)).plan).not.toHaveProperty("traps");
  expect(() =>
    validateSave({ ...initial, abyss: { ...initial.abyss, wave: -1 } }),
  ).toThrow();
  for (let wave = 1; wave <= 10; wave++) {
    const rev = await camp();
    expect((await view(a)).treasureSlot).toBeUndefined();
    if (wave === 3) {
      const buy = request(rev, { type: "ABYSS_BUY", service: "weapon" });
      await expect(send(host, buy)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      const [receipt] = await Promise.all([
        send(a, buy),
        send(b, request(rev, buy.action)),
      ]);
      expect(await send(a, buy)).toEqual(receipt);
      expect((await read()).players.map((p) => p.coins)).toEqual([3, 3]);
      await expect(send(a, request(rev, buy.action))).rejects.toMatchObject({
        code: "STALE_REVISION",
      });
    }
    if (wave === 10) {
      await expect(send(a, request(rev, ready))).rejects.toMatchObject({
        code: "WRONG_PHASE",
      });
      const vote = request(rev, { type: "ABYSS_VOTE", curse: "hide" });
      expect(
        commandSchema.safeParse(
          request(rev, { ...vote.action, playerId: b.playerId }),
        ).success,
      ).toBe(false);
      await Promise.all([
        send(b, request(rev, { type: "ABYSS_VOTE", curse: "fury" })),
        send(a, vote),
      ]);
      expect((await view(host)).abyss?.votes).toHaveLength(2);
    }
    const advanced = await next((await read()).revision);
    expect(advanced.abyss).toMatchObject({
      wave: wave + 1,
      purchases: [],
      votes: [],
    });
    if (advanced.dungeon!.room === 3) {
      expect(advanced.turnDeadlineAt).toBeNull();
      expect(advanced.bossIntroUntil).toBeGreaterThan(Date.now());
    } else expect(advanced.turnDeadlineAt).toBe(Date.now() + planDurationMs);
  }
  expect((await read()).abyss!.curses).toEqual({ fury: 0, hide: 1, famine: 0 });
  expect(await count()).toBe(0);
});
it("permite votar y comprar simultáneamente en la misma pausa de la oleada 30", async () => {
  const { a, b, camp, next, read, send } = await setup();
  for (let i = 1; i < 30; i++) {
    const rev = await camp();
    if (i % 10 === 0)
      for (const p of [a, b])
        await send(p, request(rev, { type: "ABYSS_VOTE", curse: "hide" }));
    await next((await read()).revision);
  }
  const rev = await camp();
  await send(a, request(rev, { type: "ABYSS_BUY", service: "weapon" }));
  await send(b, request(rev, { type: "ABYSS_VOTE", curse: "fury" }));
  await send(a, request(rev + 1, { type: "ABYSS_VOTE", curse: "fury" }));
  await send(b, request(rev + 2, { type: "ABYSS_BUY", service: "weapon" }));
  const game = await next(rev + 4);
  expect(game.abyss).toMatchObject({ wave: 31, curses: { fury: 1, hide: 2 } });
  expect(game.players.every((p) => p.rune === p.equipment.weapon)).toBe(true);
});
it("la derrota y el récord son atómicos, un reintento no duplica y la revancha conserva la marca", async () => {
  const { host, a, b, campaignId, camp, next, read, clock, send, count } =
    await setup();
  const second = await next(await camp());
  await send(a, await trap(second));
  const current = await read();
  const { x, y, id } = current.players[1];
  const move = { type: "PLAN_MOVE", x, y } as const;
  const lost = resolve(current, id, move, prototype, () => 1, Date.now());
  expect(lost.status).toBe("LOST");
  await expect(
    transaction(async (client) => {
      await writeGame(client, current, lost);
      throw new Error("fallo antes del recibo");
    }),
  ).rejects.toThrow("fallo antes del recibo");
  expect(await count()).toBe(0);
  expect(await read()).toEqual(current);
  const cmd = request(current.revision, move);
  const receipt = await send(b, cmd);
  expect(await send(b, cmd)).toEqual(receipt);
  expect(await count()).toBe(1);
  const record = await api.abyssRanking(a.token);
  expect(record.best).toBe(1);
  expect(record.entries).toContainEqual({
    wave: 1,
    challenge: "hardcore",
    classes: ["archer", "mage"],
    mine: true,
  });
  clock.mockReturnValue(Date.now() + 15000);
  await send(host, request(receipt.revision, { type: "REMATCH" }));
  const lobby = await read();
  expect(lobby.abyss!.wave).toBe(1);
  expect((await api.abyssRanking(host.token)).best).toBe(1);
  await send(host, request(lobby.revision, { type: "START" }));
  await send(a, await trap(await read()));
  clock.mockReturnValue((await read()).turnDeadlineAt!);
  await Promise.all([api.tickTurn(campaignId), api.tickTurn(campaignId)]);
  expect((await read()).status).toBe("LOST");
  expect(await count()).toBe(2);
  expect((await api.abyssRanking(b.token)).best).toBe(1);
  expect(await send(b, cmd)).toEqual(receipt);
  expect(await count()).toBe(2);
});
it("devuelve diez intentos por oleadas superadas y conserva el récord propio aunque quede fuera", async () => {
  const { host, campaignId } = await setup();
  const { session: other, recoveryCode } = await api.createCampaign(options);
  created.push(other.campaignId);
  expect((await api.abyssRanking(other.token)).best).toBe(0);
  await pool.query(
    `INSERT INTO abyss_results(campaign_id,revision,cleared,challenge,classes)
     VALUES ($1,1,2,'hardcore',ARRAY['paladin','bard'])`,
    [other.campaignId],
  );
  await pool.query(
    `INSERT INTO abyss_results(campaign_id,revision,cleared,challenge,classes)
    SELECT $1, i, i, 'normal', ARRAY['archer','mage'] FROM generate_series(1,12) AS i`,
    [campaignId],
  );
  const ranking = await api.abyssRanking(other.token);
  expect(ranking.entries).toHaveLength(10);
  expect(ranking.entries.map((e) => e.wave)).toEqual([
    12, 11, 10, 9, 8, 7, 6, 5, 4, 3,
  ]);
  expect(ranking.entries.every((e) => !e.mine)).toBe(true);
  expect(ranking.best).toBe(2);
  const recovered = await api.recoverCampaign(recoveryCode);
  expect(await api.abyssRanking(recovered.session.token)).toEqual(ranking);
  expect((await api.abyssRanking(host.token)).best).toBe(12);
});
