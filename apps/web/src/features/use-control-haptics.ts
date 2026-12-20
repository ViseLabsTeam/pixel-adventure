import { useEffect, useRef } from "react";
import type { GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";

type CueView = Pick<
  GameView,
  | "id"
  | "stage"
  | "dungeon"
  | "plan"
  | "round"
  | "activePlayerId"
  | "wheel"
  | "paused"
  | "status"
  | "animationPending"
  | "storageError"
  | "turnDeadlineAt"
  | "actionUsed"
  | "serverNow"
>;

export function controlCue(
  game: CueView,
  playerId: string | null,
  animating: boolean,
) {
  if (
    !playerId ||
    (!game.plan && game.activePlayerId !== playerId) ||
    game.status !== "ACTIVE" ||
    !game.dungeon ||
    game.dungeon.treasure ||
    game.paused ||
    game.storageError
  )
    return;
  const turnKey = [
    game.id,
    game.stage,
    game.dungeon.room,
    game.round,
    playerId,
  ].join("/");
  const wheel = game.wheel;
  if (wheel) {
    if (
      (wheel.kind === "dodge" || game.plan) &&
      wheel.playerId === playerId &&
      wheel.endsAt > game.serverNow
    )
      return {
        key: turnKey + "/" + wheel.kind + "/" + wheel.enemyId,
        pattern: [55, 50, 110],
        wheel,
      };
    return;
  }
  if (game.plan) return;
  if (
    !animating &&
    !game.animationPending &&
    !game.actionUsed &&
    game.turnDeadlineAt &&
    game.turnDeadlineAt > game.serverNow
  )
    return { key: turnKey, pattern: [100] };
}

export function useControlHaptics(
  { game, connected, animating, wheelOrigin }: CampaignConnection,
  playerId: string | null,
  enabled: boolean,
) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      !enabled ||
      !game ||
      !connected ||
      typeof navigator.vibrate !== "function"
    )
      return;
    const cue = controlCue(game, playerId, animating);
    if (!cue || cue.key === last.current) return;
    const origin = wheelOrigin ?? performance.now() - game.serverNow;
    const delay = cue.wheel
      ? Math.max(0, cue.wheel.startsAt + origin - performance.now())
      : 0;
    const timer = window.setTimeout(() => {
      if (
        document.hidden ||
        (cue.wheel && performance.now() >= cue.wheel.endsAt + origin)
      )
        return;
      last.current = cue.key;
      try {
        navigator.vibrate(cue.pattern);
      } catch {
        /* El navegador puede bloquear la vibración. */
      }
    }, Math.ceil(delay));
    return () => window.clearTimeout(timer);
  }, [enabled, game, connected, animating, wheelOrigin, playerId]);
}
