import type { GameView } from "@umbral/protocol";

type Wheel = NonNullable<GameView["wheel"]>;
export type TrainingOptions = {
  kind: Wheel["kind"];
  room: 1 | 2 | 3;
  distance: 1 | 2 | 3;
  strong: boolean;
};

// Perfil fijo de la práctica. El combate real siempre recibe la ruleta del servidor.
export function trainingWheel(
  { kind, room, distance, strong }: TrainingOptions,
  offset: number,
): Wheel {
  const dodge = kind === "dodge";
  const heavy = dodge && room === 3 && strong;
  const adjacent = distance === 1;
  // Arquera con salud completa, puntería 8 y evasión 6. Blanco con puntería 5 y evasión 4.
  const chance = dodge
    ? Math.round(14 + 1.5 * (6 - 5) - (heavy ? 4 : 0)) - (adjacent ? 5 : 0)
    : 21 + 2 * (8 - 4) - 3 * (distance - 1);
  const periodMs = dodge
    ? [1100, 960, 880][room - 1] - (adjacent ? 70 : 0)
    : [1400, 1100, 900][room - 1];
  return {
    kind,
    playerId: "archer",
    enemyId: "dummy",
    ability: heavy ? "ultimate" : "basic",
    chance,
    ...(dodge && { counterChance: Math.round(chance / 3) }),
    periodMs,
    offset,
    startsAt: 750,
    endsAt: 6250,
  };
}

type PracticeFeedback = { message: string; timing?: "Tarde" | "Temprano" } & (
  | { turn?: never; chance?: never; counterChance?: never }
  | { turn: number; chance: number; counterChance?: number }
);
export function practiceFeedback(
  wheel: Wheel,
  frameMs?: number,
): PracticeFeedback {
  if (
    frameMs === undefined ||
    frameMs < 0 ||
    frameMs >= wheel.endsAt - wheel.startsAt
  )
    return { message: "Tiempo agotado" };
  const { periodMs, offset, chance, kind } = wheel;
  const angle = (frameMs * 1000 + offset * periodMs) % (periodMs * 1000);
  const turn = angle / (periodMs * 1000);
  const edge = chance / 100;
  const counterChance = kind === "dodge" ? (wheel.counterChance ?? 0) : 0;
  const marker = { turn, chance, ...(counterChance > 0 && { counterChance }) };
  if (turn >= edge)
    return {
      ...marker,
      message: "Fuera del verde",
      timing: turn - edge <= 1 - turn ? "Tarde" : "Temprano",
    };
  if (
    counterChance > 0 &&
    angle >= (chance - counterChance) * 5 * periodMs &&
    angle < (chance + counterChance) * 5 * periodMs
  )
    return { ...marker, message: "¡Contraataque!" };
  return {
    ...marker,
    message: kind === "attack" ? "¡Impacto!" : "¡Esquive!",
  };
}
export function practiceResult(wheel: Wheel, frameMs?: number) {
  return practiceFeedback(wheel, frameMs).message;
}
