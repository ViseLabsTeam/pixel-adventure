import { useEffect, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import { commandFailure } from "./command-retry";
import { reconnectSchedule } from "./reconnect";
import type {
  Command,
  GameView,
  SignalRequest,
  Session,
  ApiPath,
  ApiResponse,
} from "@umbral/protocol";
import {
  SESSION_REPLACED,
  apiResponseSchemas,
  commandSchema,
  failureSchema,
  gameViewSchema,
  receiptSchema,
  sessionSchema,
  storageErrorSchema,
} from "@umbral/protocol";
class ExpiredSession extends Error {}
export async function api<Path extends ApiPath>(
  path: Path,
  body: unknown = {},
  token?: string,
  signal?: AbortSignal,
): Promise<ApiResponse<Path>> {
  const response = await fetch(`/api/${path}`, {
    signal,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = storageErrorSchema.safeParse(result);
    const message = failure.success
      ? failure.data.message
      : "No se pudo completar la operación.";
    if (path === "connect" && response.status === 401)
      throw new ExpiredSession(message);
    throw new Error(message);
  }
  const parsed = apiResponseSchemas[path].safeParse(result);
  if (!parsed.success) throw new Error("La respuesta de la mesa no es válida.");
  return parsed.data as ApiResponse<Path>;
}
function newCommandId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export function saveSession(session: Session) {
  sessionStorage.setItem("umbral.session", JSON.stringify(session));
  localStorage.setItem("umbral.lastSession", JSON.stringify(session));
}
export function loadSession() {
  for (const saved of [
    sessionStorage.getItem("umbral.session"),
    localStorage.getItem("umbral.lastSession"),
  ]) {
    if (!saved) continue;
    try {
      const parsed = sessionSchema.safeParse(JSON.parse(saved));
      if (parsed.success) return parsed.data;
    } catch {
      // Try the other saved session.
    }
  }
  return null;
}
export function useCampaign(session: Session | null) {
  const [game, setGame] = useState<GameView | null>(null),
    [connected, setConnected] = useState(false),
    [storageWarning, setStorageWarning] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState<Command | null>(null);
  const [animating, setAnimating] = useState(false);
  const [wheelOrigin, setWheelOrigin] = useState<number>();
  // Las marcas vencen incluso si se corta la conexión. Usar la hora de la
  // última proyección evita consultar la base y depender del reloj del teléfono.
  const receivedAt = useRef(0);
  useEffect(() => {
    if (!game?.signals?.length) return;
    const expires = Math.min(...game.signals.map((s) => s.expiresAt));
    const now = () => game.serverNow + performance.now() - receivedAt.current;
    const timer = window.setTimeout(
      () => {
        const cutoff = Math.max(expires, now());
        setGame((previous) =>
          previous === game
            ? {
                ...game,
                signals: game.signals?.filter((s) => s.expiresAt > cutoff),
              }
            : previous,
        );
      },
      Math.max(0, expires - now()),
    );
    return () => window.clearTimeout(timer);
  }, [game]);
  useEffect(() => {
    const remaining = game
      ? Math.max(0, game.animationUntil - game.serverNow)
      : 0;
    setAnimating(!!game?.animationPending || remaining > 0);
    const timer = setTimeout(
      () => setAnimating(!!game?.animationPending),
      remaining,
    );
    return () => clearTimeout(timer);
  }, [game?.animationUntil, game?.serverNow, game?.animationPending]);
  const room = useRef<Room | null>(null),
    retryConnection = useRef<(() => void) | null>(null),
    gameRef = useRef<GameView | null>(null),
    pendingRef = useRef<Command | null>(null);
  const storageKey = `umbral.pending.${session?.campaignId}.${session?.playerId ?? session?.role}`;
  useEffect(() => {
    if (!session) return;
    let disposed = false;
    let request: AbortController | undefined;
    const reconnect = reconnectSchedule(() => void connect());
    retryConnection.current = reconnect.retryNow;
    window.addEventListener("online", reconnect.retryNow);
    try {
      const saved: unknown = JSON.parse(
        sessionStorage.getItem(storageKey) ?? "null",
      );
      const parsed = commandSchema.safeParse(saved);
      pendingRef.current = parsed.success ? parsed.data : null;
      if (!parsed.success) sessionStorage.removeItem(storageKey);
      setPending(pendingRef.current);
    } catch {
      pendingRef.current = null;
      sessionStorage.removeItem(storageKey);
    }
    const connect = async () => {
      try {
        request = new AbortController();
        const timer = setTimeout(() => request?.abort(), 15_000);
        const { roomId } = await api(
          "connect",
          {},
          session.token,
          request.signal,
        ).finally(() => clearTimeout(timer));
        if (disposed) return;
        const joined = await new Client(`${location.origin}/realtime`).joinById(
          roomId,
          { token: session.token },
        );
        if (disposed) {
          void joined.leave();
          return;
        }
        // Rejoin using our durable token, including after a backend restart.
        joined.reconnection.enabled = false;
        room.current = joined;
        let synchronized = false;
        let rtt = 0,
          measuredAt = -Infinity;
        joined.onMessage("state", (input: unknown) => {
          if (room.current !== joined) return;
          const received = performance.now();
          if (received - measuredAt > 15000) {
            measuredAt = received;
            joined.ping((ms) => {
              if (Number.isFinite(ms) && ms >= 0 && ms <= 600) rtt = ms;
            });
          }
          const parsed = gameViewSchema.safeParse(input);
          if (!parsed.success || parsed.data.id !== session.campaignId) {
            setError("El estado recibido de la mesa no es válido.");
            return;
          }
          const state = parsed.data;
          if (!gameRef.current || state.revision >= gameRef.current.revision) {
            if (!state.storageError) setStorageWarning("");
            if (!synchronized) {
              synchronized = true;
              reconnect.reset();
              setConnected(true);
              setError("");
              if (pendingRef.current)
                joined.send("command", pendingRef.current);
            }
            // Mismo reloj para ambas pantallas. Una medición congestionada
            // al entrar a la sala no debe adelantar la aguja media vuelta.
            if (
              state.wheel &&
              (!gameRef.current?.wheel ||
                state.revision !== gameRef.current.revision ||
                gameRef.current.serverNow + 3000 < state.serverNow)
            ) {
              const lead = Math.min(80, rtt / 2);
              setWheelOrigin(received - state.serverNow - lead);
            }
            gameRef.current = state;
            receivedAt.current = received;
            setGame(state);
          }
        });
        joined.onMessage("receipt", (input: unknown) => {
          if (room.current !== joined) return;
          const parsed = receiptSchema.safeParse(input);
          if (!parsed.success) {
            setError("El recibo recibido de la mesa no es válido.");
            return;
          }
          const receipt = parsed.data;
          if (pendingRef.current?.commandId === receipt.commandId) {
            pendingRef.current = null;
            setPending(null);
            sessionStorage.removeItem(storageKey);
            setError("");
          }
        });
        joined.onMessage("failure", (input: unknown) => {
          if (room.current !== joined) return;
          const parsed = failureSchema.safeParse(input);
          if (!parsed.success) {
            setError("La respuesta de la mesa no es válida.");
            return;
          }
          const failure = parsed.data;
          const outcome = commandFailure(
            failure,
            pendingRef.current?.commandId,
          );
          if (outcome === "ignore") return;
          setError(failure.message);
          if (outcome === "reject") {
            pendingRef.current = null;
            setPending(null);
            sessionStorage.removeItem(storageKey);
          }
        });
        joined.onMessage("storage-error", (input: unknown) => {
          if (room.current !== joined) return;
          const parsed = storageErrorSchema.safeParse(input);
          if (!parsed.success) return;
          setStorageWarning(parsed.data.message);
          setGame((previous) =>
            previous ? { ...previous, storageError: true } : null,
          );
        });
        joined.onLeave((code: number) => {
          if (room.current !== joined) return;
          setConnected(false);
          room.current = null;
          if (code === SESSION_REPLACED) {
            setError(
              "Este control fue reemplazado. Recuperá tu personaje desde la mesa.",
            );
            return;
          }
          setError("Conexión interrumpida. Volviendo a la mesa…");
          reconnect.afterFailure();
        });
        joined.onError((_code: number, message?: string) => {
          if (room.current === joined)
            setError(message ?? "Conexión interrumpida.");
        });
        // Colyseus entrega el estado enviado en onJoin al completar el saludo.
      } catch (cause) {
        if (!disposed) {
          setConnected(false);
          setError(
            cause instanceof Error ? cause.message : "No se pudo conectar.",
          );
          if (!(cause instanceof ExpiredSession)) reconnect.afterFailure();
        }
      }
    };
    void connect();
    return () => {
      disposed = true;
      request?.abort();
      reconnect.reset();
      retryConnection.current = null;
      window.removeEventListener("online", reconnect.retryNow);
      const current = room.current;
      room.current = null;
      gameRef.current = null;
      setStorageWarning("");
      setGame(null);
      setConnected(false);
      void current?.leave();
    };
  }, [session?.token]);
  function command(action: Command["action"], expectedRevision?: number) {
    // El inicio de la ruleta lo fija el servidor. El acuse de la animación
    // anterior puede tardar más en llegar al control que la propia animación.
    if (
      !connected ||
      !room.current ||
      !gameRef.current ||
      pendingRef.current ||
      (animating && action.type !== "STOP_WHEEL")
    )
      return;
    const plan = gameRef.current.plan;
    // La reserva de otro héroe puede cambiar la revisión entre render y toque.
    // Solo las decisiones de la misma etapa admiten ese desfase.
    const sameStep =
      plan &&
      expectedRevision !== undefined &&
      expectedRevision >= plan.since &&
      expectedRevision < gameRef.current.revision &&
      ((action.type === "PLAN_MOVE" && plan.step === "position") ||
        (action.type === "PLAN_ATTACK" && plan.step === "attack"));
    if (
      expectedRevision !== undefined &&
      expectedRevision !== gameRef.current.revision &&
      !sameStep
    ) {
      setError(
        "La partida cambió. Revisá tu elección antes de confirmar otra vez.",
      );
      return;
    }
    const next: Command = {
      commandId: newCommandId(),
      expectedRevision: expectedRevision ?? gameRef.current.revision,
      action,
    };
    pendingRef.current = next;
    setPending(next);
    setError("");
    sessionStorage.setItem(storageKey, JSON.stringify(next));
    room.current.send("command", next);
  }
  function retry() {
    if (room.current) {
      room.current.send("sync");
      if (connected && pendingRef.current)
        room.current.send("command", pendingRef.current);
    } else retryConnection.current?.();
  }
  return {
    wheelOrigin,
    animationComplete: (revision: number) =>
      room.current?.send("animation-complete", revision),
    animating,
    game,
    connected,
    error: error || storageWarning,
    pending,
    command,
    retry,
    select: (id: string | null) => room.current?.send("select", id),
    signal: (request: SignalRequest) => {
      if (connected) room.current?.send("signal", request);
    },
  };
}
export type CampaignConnection = ReturnType<typeof useCampaign>;
