type Point = { x: number; y: number };

export function flightPlan(
  type: string,
  from: Point,
  to: Point,
  durationMs: number,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  if ((!dx && !dy) || durationMs <= 0) return;
  if (type !== "goblin-archer" && type !== "wisp") return;
  const arrow = type === "goblin-archer";
  // El arquero suelta al terminar el cuarto cuadro y el Eco al terminar el quinto.
  const delay = durationMs * (arrow ? 460 / 750 : 0.5);
  return {
    kind: arrow ? ("arrow" as const) : ("orb" as const),
    action:
      arrow && Math.abs(dy) > Math.abs(dx)
        ? dy < 0
          ? "basicUp"
          : "basicDown"
        : "basic",
    angle: Math.atan2(dy, dx),
    delay,
    duration: durationMs - delay,
  };
}

export type Flight = NonNullable<ReturnType<typeof flightPlan>>;
