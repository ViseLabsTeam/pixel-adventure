import { useEffect, useRef, useState } from "react";
import { animationGraceMs, combatPresentation } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { battleSpeed } from "@umbral/protocol";

export function impactWindow(kind: string, remaining: number, speed = 1) {
  const d20 = kind === "ATTACK_D20" || kind === "ATTACK_MISS_ROLL";
  const reveal = d20
    ? combatPresentation.rollResultMs
    : kind === "COUNTER"
      ? combatPresentation.counterMs - combatPresentation.counterImpactMs
      : combatPresentation.totalMs;
  return {
    result: Math.max(0, remaining - reveal / speed),
    health: d20
      ? null
      : Math.max(0, remaining - combatPresentation.lingerMs / speed),
  };
}

export function useImpactPresentation(game: GameView | null) {
  const presented = useRef<GameView | null>(null);
  const [revealedRevision, setRevealedRevision] = useState(-1);
  const [healthRevision, setHealthRevision] = useState(-1);
  const prior = presented.current;
  const lastImpact =
    game?.animationPending && prior
      ? game.events
          .slice()
          .reverse()
          .find(
            (event) =>
              event.actorId &&
              event.targetId &&
              [
                "ATTACK_D20",
                "ATTACK_MISS_ROLL",
                "ATTACK",
                "ENEMY",
                "MISS",
                "COUNTER",
              ].includes(event.kind) &&
              !prior.events.some((old) => old.id === event.id),
          )
      : undefined;

  const timing =
    game && lastImpact
      ? impactWindow(
          lastImpact.kind,
          game.animationUntil - game.serverNow - animationGraceMs,
          game.tactical ? battleSpeed : 1,
        )
      : null;
  const result = timing?.result,
    health = timing?.health;

  useEffect(() => {
    if (game && !game.animationPending) presented.current = game;
  }, [game]);

  useEffect(() => {
    if (!game || result === undefined) return;
    const resultTimer = window.setTimeout(
      () => setRevealedRevision(game.revision),
      result,
    );
    const healthTimer =
      health == null
        ? undefined
        : window.setTimeout(() => setHealthRevision(game.revision), health);
    return () => {
      window.clearTimeout(resultTimer);
      window.clearTimeout(healthTimer);
    };
  }, [game?.revision, result, health]);

  return {
    prior,
    resultHidden: result !== undefined && revealedRevision !== game?.revision,
    attackInFlight: health != null && healthRevision !== game?.revision,
  };
}
