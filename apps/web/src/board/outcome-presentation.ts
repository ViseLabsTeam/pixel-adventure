import { combatPresentation } from "@umbral/content";
import type { GameView } from "@umbral/protocol";

type Event = GameView["events"][number];
type Point = { x: number; y: number };

export function isBoardAttack(event: Event) {
  return Boolean(
    event.actorId &&
      event.targetId &&
      ["ATTACK", "ENEMY", "MISS", "COUNTER"].includes(event.kind),
  );
}

export function impactTiming(kind: string) {
  const { resultMs, lingerMs, counterMs, counterImpactMs } = combatPresentation;
  // The counter budget includes the projectile, label and health bar.
  const flight = kind === "COUNTER" ? counterImpactMs : 0;
  const hold = flight ? counterMs - flight - lingerMs : resultMs;
  return { flight, hold, linger: lingerMs, display: hold + lingerMs };
}

export function impactLabel(event: Event) {
  if (event.kind === "MISS" || event.kind === "ATTACK_MISS_ROLL")
    return event.outcome === "dodge" ? "Esquiva" : "Fallo";
  const amount = event.hits?.length
    ? event.hits.map((value) => "−" + value).join("  ")
    : "-" + (event.amount ?? 0);
  if (event.kind === "COUNTER") return "Contra\n" + amount;
  return event.outcome === "critical" ? "¡Crítico!\n" + amount : amount;
}

export function rollDodgeDelay(event: Event, rollMs: number) {
  if (event.kind !== "ATTACK_MISS_ROLL" || event.outcome !== "dodge") return;
  return Math.max(0, rollMs - combatPresentation.resultMs);
}

// Move only the defender's artwork, perpendicular to the incoming attack.
export function dodgeOffset(from: Point, to: Point, progress: number) {
  if (progress <= 0 || progress >= 1) return { x: 0, y: 0 };
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (!length) return { x: 0, y: 0 };
  const distance = 22 * Math.sin(Math.PI * progress);
  return { x: (-dy * distance) / length, y: (dx * distance) / length };
}
