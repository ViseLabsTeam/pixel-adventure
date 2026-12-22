import type { IncomingMessage } from "node:http";
import { Server, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { z } from "zod";
import { configureHttp, httpErrorHandler } from "./http.js";
import { createLabService, labCatalog } from "./application/combat-lab.js";
import { simulationRoute } from "./simulation-route.js";
import {
  CampaignRoom,
  activeRooms,
  roomCreationKey,
} from "./rooms/campaign-room.js";
import {
  authenticate,
  abyssRanking,
  createCampaign,
  joinCampaign,
  classAvailability,
  reserveClass,
  releaseClass,
  recoverCampaign,
  reclaimPlayer,
  claimPlayer,
  readGame,
} from "./application/campaigns.js";
import { pool } from "./persistence/database.js";
import { migrate } from "./persistence/migrate.js";
import { allowedOrigins, originAllowed } from "./origin-policy.js";
const port = Number(process.env.PORT ?? 2567);
const allowed = allowedOrigins(process.env.APP_ORIGINS ?? "");
const roomLocks = new Map<string, Promise<string>>();
async function ensureRoom(campaignId: string) {
  const existing = activeRooms.get(campaignId);
  if (existing) return existing;
  let pending = roomLocks.get(campaignId);
  if (!pending) {
    pending = matchMaker
      .createRoom("campaign", { campaignId, creationKey: roomCreationKey })
      .then((r) => r.roomId)
      .finally(() => roomLocks.delete(campaignId));
    roomLocks.set(campaignId, pending);
  }
  return pending;
}
const app = express();
const stopHttp = configureHttp(app, allowed);
app.get("/health/live", (_req, res) => res.json({ ok: true }));
app.get("/health/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});
const recoveryBody = z.object({ recoveryCode: z.string().max(120) });
const claimBody = z.object({ claimCode: z.string().length(16) });
const reclaimBody = z.object({ playerId: z.uuid() });

const practice = createLabService();
app.post("/api/lab/simulate", simulationRoute());
app.post("/api/lab/catalog", (_req, res) => res.json(labCatalog()));
app.post("/api/lab", (req, res) => {
  const token = req.headers.authorization?.match(
    /^Bearer ([\da-f-]{36})$/i,
  )?.[1];
  res.json(practice(req.body, token));
});
app.post("/api/campaigns", async (req, res) =>
  res.json(await createCampaign(req.body)),
);
app.post("/api/abyss-ranking", async (req, res) => {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1] ?? "";
  res.json(await abyssRanking(token));
});
app.post("/api/join", async (req, res) =>
  res.json(await joinCampaign(req.body)),
);
app.post("/api/class-availability", async (req, res) =>
  res.json(await classAvailability(req.body)),
);
app.post("/api/reserve-class", async (req, res) =>
  res.json(await reserveClass(req.body)),
);
app.post("/api/release-class", async (req, res) =>
  res.json(await releaseClass(req.body)),
);
app.post("/api/recover", async (req, res) =>
  res.json(await recoverCampaign(recoveryBody.parse(req.body).recoveryCode)),
);
app.post("/api/claim", async (req, res) =>
  res.json(await claimPlayer(claimBody.parse(req.body).claimCode)),
);
app.post("/api/reclaim", async (req, res) =>
  res.json(
    await reclaimPlayer(
      req.headers.authorization?.replace(/^Bearer /, "") ?? "",
      reclaimBody.parse(req.body).playerId,
    ),
  ),
);
app.post("/api/connect", async (req, res) => {
  const auth = await authenticate(
    req.headers.authorization?.replace(/^Bearer /, "") ?? "",
  );
  const game = await readGame(auth.campaignId);
  res.json({ roomId: await ensureRoom(auth.campaignId), code: game.code });
});
app.use(httpErrorHandler);
const server = new Server({
  greet: false,
  transport: new WebSocketTransport({
    maxPayload: 16384,
    pingInterval: 3000,
    pingMaxRetries: 2,
    verifyClient: ({ origin, req }: { origin: string; req: IncomingMessage }) =>
      originAllowed(
        origin,
        req.headers["x-forwarded-host"] ?? req.headers.host,
        allowed,
      ),
  }),
  express: (transportApp) => {
    transportApp.disable("x-powered-by");
    transportApp.use(app);
  },
  beforeListen: migrate,
});
server.define("campaign", CampaignRoom);
server.onShutdown(async () => {
  stopHttp();
  await pool.end();
});
await server.listen(port, "0.0.0.0");
const activeCampaigns = await pool.query(
  "SELECT id FROM campaigns WHERE snapshot->>'status'='ACTIVE'",
);
for (const campaign of activeCampaigns.rows)
  await ensureRoom(campaign.id as string);
console.log(`Umbral server ready on :${port}`);
