import { randomBytes } from "node:crypto";
import { Room, type Client } from "@colyseus/core";
import {
  authenticate,
  finishAnimation,
  execute,
  tickTurn,
  readGame,
  projectView,
  publicField,
  updates,
  type Auth,
} from "../application/campaigns.js";
import { RuleError } from "@umbral/core";
import { ZodError } from "zod";
import { SESSION_REPLACED } from "@umbral/protocol";
import { validRoomSessions } from "../application/room-sessions.js";
import { MapSignals } from "./map-signals.js";
export const roomCreationKey = randomBytes(32).toString("hex");
export const activeRooms = new Map<string, string>();
export class CampaignRoom extends Room {
  campaignId = "";
  selectedTarget: string | null = null;
  storageError = false;
  private credentials = new Map<string, string>();
  private refreshChain = Promise.resolve();
  private refreshRequested = false;
  private messageCounts = new Map<string, { since: number; count: number }>();
  private lastSync = new Map<string, number>();
  private signals = new MapSignals();
  private turnTimer?: ReturnType<typeof setTimeout>;
  private idleTimer?: ReturnType<typeof setTimeout>;
  private retryTurnAt = 0;
  private closing = false;
  private changed = () => {
    void this.refresh();
  };
  onCreate(options: { campaignId: string; creationKey?: string }) {
    if (options.creationKey !== roomCreationKey)
      throw new Error("Use the authenticated connect endpoint");
    this.campaignId = options.campaignId;
    this.maxClients = 10;
    this.autoDispose = false;
    if (activeRooms.has(this.campaignId))
      throw new Error("Campaign already has a room");
    activeRooms.set(this.campaignId, this.roomId);
    updates.on(this.campaignId, this.changed);
    this.onMessage("sync", (client) => {
      if (!this.allowMessage(client.sessionId)) return;
      const now = Date.now();
      if (now - (this.lastSync.get(client.sessionId) ?? 0) < 500) return;
      this.lastSync.set(client.sessionId, now);
      void this.refresh();
    });
    this.onMessage("animation-complete", async (client, revision: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      if (
        typeof revision !== "number" ||
        !Number.isSafeInteger(revision) ||
        revision < 0
      )
        return;
      try {
        await finishAnimation(
          this.credentials.get(client.sessionId) ?? "",
          revision,
        );
      } catch (error) {
        if (!(error instanceof RuleError))
          client.send("storage-error", {
            message:
              "No se pudo confirmar el fin de la animación. Reintentá la sincronización.",
          });
      }
    });
    this.onMessage("signal", (client, payload: unknown) => {
      if (
        this.credentials.has(client.sessionId) &&
        this.allowMessage(client.sessionId) &&
        this.signals.request(
          client.sessionId,
          client.auth as Auth,
          payload,
          Date.now(),
        )
      )
        void this.refresh();
    });
    this.onMessage("select", async (client, payload: unknown) => {
      if (!this.allowMessage(client.sessionId)) return;
      try {
        const auth = await authenticate(
          this.credentials.get(client.sessionId) ?? "",
        );
        const game = await readGame(this.campaignId);
        if (
          auth.role === "PLAYER" &&
          !game.plan &&
          game.pausedAt === undefined &&
          !game.wheel &&
          auth.playerId === game.activePlayerId &&
          (payload === null ||
            game.enemies.some((e) => e.id === payload && e.hp > 0))
        ) {
          this.selectedTarget = payload as string | null;
          await this.refresh();
        }
      } catch {
        /* State sync reports connection failures. */
      }
    });
    this.onMessage("command", async (client, input: unknown) => {
      if (!this.allowMessage(client.sessionId)) {
        client.send("failure", {
          commandId:
            typeof input === "object" && input
              ? Reflect.get(input, "commandId")
              : null,
          code: "RATE_LIMITED",
          message: "Demasiados mensajes. Esperá un momento y reintentá.",
        });
        return;
      }
      try {
        const receipt = await execute(
          this.credentials.get(client.sessionId)!,
          input,
          () => this.onlineIds(),
        );
        this.storageError = false;
        await this.refreshChain;
        client.send("receipt", receipt);
      } catch (error) {
        const known = error instanceof RuleError || error instanceof ZodError;
        if (!known) {
          this.storageError = true;
          console.error("command_storage_error");
        }
        client.send("failure", {
          commandId:
            typeof input === "object" && input
              ? Reflect.get(input, "commandId")
              : null,
          code:
            error instanceof RuleError
              ? error.code
              : known
                ? "INVALID_COMMAND"
                : "STORAGE_UNAVAILABLE",
          message:
            error instanceof RuleError
              ? error.message
              : known
                ? "Comando inválido."
                : "No se pudo confirmar el guardado. Reintentá la misma operación.",
        });
        await this.refresh();
      }
    });
    void this.refresh();
  }
  async onAuth(_client: Client, options: { token?: string }) {
    const auth = await authenticate(options.token ?? "");
    if (auth.campaignId !== this.campaignId)
      throw new RuleError("FORBIDDEN", "Sesión de otra mesa.");
    return auth;
  }
  async onJoin(client: Client, options: { token: string }) {
    this.cancelIdleDisposal();
    this.credentials.set(client.sessionId, options.token);
    const auth = client.auth as Auth;
    if (auth.playerId)
      for (const other of this.clients) {
        if (
          other !== client &&
          (other.auth as Auth)?.playerId === auth.playerId
        )
          this.replace(other);
      }
    await this.refresh();
  }
  private replace(client: Client) {
    this.signals.remove(client.sessionId);
    this.credentials.delete(client.sessionId);
    client.leave(SESSION_REPLACED);
  }
  onLeave(client: Client) {
    this.signals.remove(client.sessionId);
    this.credentials.delete(client.sessionId);
    this.messageCounts.delete(client.sessionId);
    this.lastSync.delete(client.sessionId);
    void this.refresh();
  }
  onDispose() {
    this.closing = true;
    clearTimeout(this.turnTimer);
    clearTimeout(this.idleTimer);
    updates.off(this.campaignId, this.changed);
    if (activeRooms.get(this.campaignId) === this.roomId)
      activeRooms.delete(this.campaignId);
  }
  private cancelIdleDisposal() {
    clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    this.autoDispose = false;
  }
  private disposeWhenIdle() {
    if (this.idleTimer || this.clients.length) return;
    // Dejar que Colyseus respete las reservas en curso. El próximo acceso
    // vuelve a abrir la sala desde el guardado a través de /api/connect.
    this.idleTimer = setTimeout(() => {
      this.idleTimer = undefined;
      if (!this.clients.length && !this.closing) this.autoDispose = true;
    }, 60_000);
  }
  onlineIds() {
    return [
      ...new Set(
        this.clients
          .filter((c) => this.credentials.has(c.sessionId))
          .map((c) => (c.auth as Auth).playerId)
          .filter((id): id is string => !!id),
      ),
    ];
  }
  private allowMessage(sessionId: string) {
    const now = Date.now();
    let record = this.messageCounts.get(sessionId);
    if (!record || now - record.since >= 10_000) {
      record = { since: now, count: 0 };
      this.messageCounts.set(sessionId, record);
    }
    return ++record.count <= 50;
  }
  refresh() {
    if (this.closing) return this.refreshChain;
    this.cancelIdleDisposal();
    if (this.refreshRequested) return this.refreshChain;
    this.refreshRequested = true;
    this.refreshChain = this.refreshChain
      .catch(() => undefined)
      .then(async () => {
        this.refreshRequested = false;
        try {
          const game = await readGame(this.campaignId);
          if (this.closing) return;
          this.storageError = false;
          this.scheduleTurn(game);
          // Una sola lectura de sesiones para la mesa y los seis controles.
          // Una incorporación durante la consulta genera su propia actualización.
          const recipients = this.clients
            .filter((client) => this.credentials.has(client.sessionId))
            .map((client) => ({ client, auth: client.auth as Auth }));
          if (!recipients.length) return;
          const valid = await validRoomSessions(
            this.campaignId,
            recipients.map(({ auth }) => auth),
          );
          if (this.closing) return;
          for (const { client, auth } of recipients) {
            if (
              this.credentials.has(client.sessionId) &&
              !valid.has(auth.tokenHash)
            )
              this.replace(client);
          }
          const online = this.onlineIds();
          const authorized = recipients.filter(({ client }) =>
            this.credentials.has(client.sessionId),
          );
          const signals = this.signals.authorized(
            game,
            authorized.map(({ client }) => client.sessionId),
            Date.now(),
          );
          // La ruta prevista solo depende del tablero público de esta revisión.
          const field = publicField(game);
          for (const { client, auth } of authorized) {
            const view = projectView(
              game,
              auth,
              online,
              this.selectedTarget,
              this.storageError,
              field,
            );
            if (signals.length) view.signals = signals;
            client.send("state", view);
          }
        } catch {
          this.storageError = true;
          if (!this.closing) {
            clearTimeout(this.turnTimer);
            this.turnTimer = setTimeout(() => void this.refresh(), 1000);
          }
          for (const client of this.clients)
            client.send("storage-error", {
              message:
                "La base de datos no está disponible. La partida está detenida.",
            });
        }
      });
    return this.refreshChain;
  }
  private scheduleTurn(game: Awaited<ReturnType<typeof readGame>>) {
    clearTimeout(this.turnTimer);
    if (this.closing) return;
    this.cancelIdleDisposal();
    if (
      game.pausedAt !== undefined ||
      game.status !== "ACTIVE" ||
      (game.dungeon?.treasure && !game.animationPending)
    )
      return this.disposeWhenIdle();
    const due =
      game.dungeon &&
      !game.dungeon.treasure &&
      !game.wheel &&
      (game.plan ? game.plan.step === "resolve" : game.actionUsed) &&
      !game.pendingAttack
        ? (game.animationUntil ?? Date.now())
        : game.wheel && game.animationPending && game.animationUntil
          ? game.animationUntil
          : game.wheel
            ? game.wheel.endsAt
            : game.turnDeadlineAt === undefined
              ? Date.now()
              : game.turnDeadlineAt === null
                ? (game.animationUntil ?? Date.now())
                : game.turnDeadlineAt;
    this.turnTimer = setTimeout(
      () => {
        void tickTurn(this.campaignId)
          .then((changed) => {
            this.retryTurnAt = 0;
            // tickTurn ya emitió updates al confirmar un cambio.
            if (!changed) return this.refresh();
          })
          .catch(() => {
            this.retryTurnAt = Date.now() + 1000;
            console.error("turn_timer_storage_error");
            void this.refresh();
          });
      },
      Math.max(0, Math.max(due, this.retryTurnAt) - Date.now()),
    );
  }
}
