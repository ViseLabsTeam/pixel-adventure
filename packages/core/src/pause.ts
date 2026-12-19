import type { Game } from "./index";
import { requireRule } from "./rule-error";

// Una pausa es una revisión de la misma jugada. Conserva también el
// tiempo de preparación si todavía no había empezado a girar la aguja.
export function changePause(
  game: Game,
  actorId: string | null,
  type: "PAUSE" | "RESUME",
  now?: number,
) {
  requireRule(
    actorId === null,
    "FORBIDDEN",
    "Solo quien coordina puede pausar la mesa.",
  );
  requireRule(
    game.status === "ACTIVE" &&
      game.dungeon &&
      !game.dungeon.treasure &&
      now !== undefined,
    "WRONG_PHASE",
    "La pausa está disponible durante el combate.",
  );
  requireRule(
    !game.animationPending && (game.animationUntil ?? 0) <= now,
    "ANIMATION_PLAYING",
    "Esperá a que termine la animación.",
  );
  delete game.trickUntil;
  delete game.bossIntroUntil;
  const w = game.wheel;
  if (type === "PAUSE") {
    const deadline = w?.endsAt ?? game.turnDeadlineAt;
    requireRule(
      game.pausedAt === undefined && deadline && deadline > now,
      "NO_ACTIVE_CLOCK",
      "El reloj no está corriendo.",
    );
    game.pausedAt = now;
    game.turnRemainingMs = deadline - now;
    game.turnDeadlineAt = null;
    return;
  }
  requireRule(
    game.pausedAt !== undefined && game.turnRemainingMs,
    "NOT_PAUSED",
    "La mesa no está en pausa.",
  );
  const delta = now - game.pausedAt;
  if (w) {
    w.startsAt += delta;
    w.endsAt += delta;
  }
  game.turnDeadlineAt = now + game.turnRemainingMs;
  delete game.pausedAt;
}

export function validatePause(game: Game) {
  if (game.trickUntil !== undefined)
    requireRule(
      game.dungeon?.challenge === "tontin" &&
        !game.dungeon.treasure &&
        game.status === "ACTIVE" &&
        game.dungeon.room === 1 &&
        game.round === 1 &&
        !game.wheel &&
        game.pausedAt === undefined &&
        game.trickUntil === game.animationUntil,
      "INCOMPATIBLE_SAVE",
      "La presentación guardada no coincide con el inicio de la expedición.",
    );
  const paused = game.pausedAt;
  if (paused === undefined) return;
  requireRule(
    game.dungeon &&
      !game.dungeon.treasure &&
      game.status === "ACTIVE" &&
      game.players.some((p) => p.hp && p.id === game.activePlayerId) &&
      !game.animationPending &&
      (game.animationUntil ?? 0) <= paused &&
      game.turnDeadlineAt === null &&
      (game.turnRemainingMs ?? 0) > 0 &&
      (!game.wheel ||
        (game.wheel.endsAt - paused === game.turnRemainingMs &&
          paused >= game.wheel.startsAt - 750)),
    "INCOMPATIBLE_SAVE",
    "La pausa guardada no coincide con el reloj de la mesa.",
  );
}
