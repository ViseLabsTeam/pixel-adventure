import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Client } from "@colyseus/core";
import { SESSION_REPLACED } from "@umbral/protocol";
import { updates, type Auth } from "../application/campaigns.js";
import { activeRooms, CampaignRoom, roomCreationKey } from "./campaign-room.js";

const { query, readGame, tickTurn, publicField } = vi.hoisted(() => ({
  query: vi.fn(),
  readGame: vi.fn(),
  tickTurn: vi.fn(),
  publicField: vi.fn(),
}));
vi.mock("../persistence/database.js", () => ({ pool: { query } }));
vi.mock("../application/campaigns.js", async () => ({
  updates: new (await import("node:events")).EventEmitter(),
  readGame,
  tickTurn,
  publicField,
  projectView: (_game: unknown, auth: Auth, online: string[]) => ({
    viewer: auth.playerId,
    online,
  }),
}));

const campaignId = "campaign";
let room: CampaignRoom;
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  readGame.mockResolvedValue({ status: "LOBBY" });
  room = new CampaignRoom();
  room.roomId = "room";
  room.onCreate({ campaignId, creationKey: roomCreationKey });
});
afterEach(() => {
  room.onDispose();
  vi.useRealTimers();
});

function member(id: number) {
  const auth: Auth = {
    campaignId,
    role: id ? "PLAYER" : "COORDINATOR",
    playerId: id ? String(id) : null,
    tokenHash: "hash-" + id,
  };
  const send = vi.fn();
  const leave = vi.fn();
  // Doble del cliente de transporte. La sala recibe el resultado de onAuth.
  const client = {
    sessionId: String(id),
    auth,
    send,
    leave,
  } as unknown as Client;
  const row = {
    token_hash: auth.tokenHash,
    player_id: auth.playerId,
    role: auth.role,
  };
  const join = () => {
    room.clients.push(client);
    return room.onJoin(client, { token: "test-" + id });
  };
  return { row, client, send, leave, join };
}

it("comprueba mesa y seis celulares juntos antes de enviar una proyección por sesión", async () => {
  const party = Array.from({ length: 7 }, (_, i) => member(i));
  const rows = party.map((m) => m.row);
  query.mockResolvedValue({ rows });
  await Promise.all(party.map((m) => m.join()));
  expect(query).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledWith(
    expect.stringContaining("campaign_id=$1"),
    [campaignId, rows.map((r) => r.token_hash)],
  );
  expect(publicField).toHaveBeenCalledTimes(1);
  for (const m of party)
    expect(m.send).toHaveBeenCalledWith("state", {
      viewer: m.row.player_id,
      online: ["1", "2", "3", "4", "5", "6"],
    });

  // El primer control se revocó y el segundo ya no tiene el mismo actor.
  query.mockResolvedValue({
    rows: [rows[0], { ...rows[2], player_id: "1" }, ...rows.slice(3)],
  });
  await room.refresh();
  for (const m of party.slice(1, 3)) {
    expect(m.leave).toHaveBeenCalledWith(SESSION_REPLACED);
    expect(m.send).toHaveBeenCalledTimes(1);
  }
  expect(party[0].send).toHaveBeenLastCalledWith("state", {
    viewer: null,
    online: ["3", "4", "5", "6"],
  });
});

it("una caída de la consulta de sesiones impide publicar y se reintenta sin expulsar al grupo", async () => {
  const m = member(1);
  query
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValue({ rows: [m.row] });
  await m.join();
  expect(m.leave).not.toHaveBeenCalled();
  expect(m.send).toHaveBeenCalledTimes(1);
  expect(m.send).toHaveBeenCalledWith("storage-error", expect.any(Object));
  await vi.advanceTimersByTimeAsync(1000);
  expect(m.send).toHaveBeenLastCalledWith("state", {
    viewer: "1",
    online: ["1"],
  });
});

it("mantiene el reloj sin clientes y evita publicar dos veces el mismo vencimiento", async () => {
  readGame.mockResolvedValue({
    status: "ACTIVE",
    turnDeadlineAt: Date.now() + 70_000,
  });
  tickTurn.mockImplementation(async () => {
    readGame.mockResolvedValue({ status: "LOST" });
    updates.emit(campaignId);
    return true;
  });
  await room.refresh();
  readGame.mockClear();
  await vi.advanceTimersByTimeAsync(65_000);
  expect(room.autoDispose).toBe(false);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(tickTurn).toHaveBeenCalledTimes(1);
  expect(readGame).toHaveBeenCalledTimes(1);
  expect(publicField).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(room.autoDispose).toBe(true);
});

it("recuperar una sala cancela su descarte y cerrarla libera el listener", async () => {
  readGame.mockResolvedValue({ status: "ACTIVE", pausedAt: Date.now() });
  await room.refresh();
  await vi.advanceTimersByTimeAsync(59_000);
  const m = member(1);
  query.mockResolvedValue({ rows: [m.row] });
  await m.join();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(room.autoDispose).toBe(false);
  expect(tickTurn).not.toHaveBeenCalled();
  room.onDispose();
  expect(activeRooms.has(campaignId)).toBe(false);
  expect(updates.listenerCount(campaignId)).toBe(0);
});
