import type { Flight } from "../board/attack-flight";
import { arrowPosition } from "./arrow-path";

type Brush = CanvasRenderingContext2D;

// Cuantizar a píxeles de dos puntos y derivar cada partícula del reloj del visor.
// Así el mismo instante se ve igual al avanzar o retroceder en la línea de tiempo.
function spark(ctx: Brush, x: number, y: number, r: number) {
  const px = Math.round(x / 2) * 2,
    py = Math.round(y / 2) * 2;
  ctx.fillStyle = "#f79531";
  ctx.fillRect(px - r, py - 1, r * 2, 2);
  ctx.fillRect(px - 1, py - r, 2, r * 2);
  ctx.fillStyle = "#fff9b2";
  ctx.fillRect(px - 1, py - 1, 3, 3);
}

export function amberFlight(
  ctx: Brush,
  plan: Flight,
  ms: number,
  distance: number,
) {
  const time = ms - plan.delay;
  const impact = time - plan.duration;
  if (time < -180 || impact >= 300) return;
  ctx.save();
  ctx.rotate(plan.angle);
  if (time < 0) {
    const start = arrowPosition(distance, 0, plan.angle);
    ctx.translate(start.x - 27, start.y);
    const charge = (time + 180) / 180;
    ctx.globalAlpha = charge;
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5 + charge;
      const radius = 4 + 26 * (1 - charge);
      spark(ctx, 33 + Math.cos(angle) * radius, Math.sin(angle) * radius, 3);
    }
    spark(ctx, 33, 0, Math.round(8 * charge));
  } else if (impact < 0) {
    const progress = time / plan.duration;
    const { x: head, y, angle } = arrowPosition(distance, progress, plan.angle);
    ctx.translate(head, y);
    ctx.rotate(angle);
    const length = Math.max(0, Math.min(90, head - 16));
    for (let i = 0; i < length; i += 3) {
      const power = 1 - i / length;
      ctx.globalAlpha = power * power;
      ctx.fillStyle = "#ff8e24";
      ctx.fillRect(-i - 6, -4, 4, 8);
      ctx.fillStyle = "#ffe994";
      ctx.fillRect(-i - 6, -1, 4, 2);
    }
    for (let i = 0; i < 8; i++) {
      const age = (progress * 2 + i / 8) % 1;
      ctx.globalAlpha = 1 - age;
      spark(ctx, -age * length, (i % 2 ? 1 : -1) * (3 + age * (6 + i)), 2);
    }
    ctx.globalAlpha = 1;
    spark(ctx, 16, 0, 4);
  } else {
    ctx.translate(distance, 0);
    const t = impact / 300;
    ctx.globalAlpha = 1 - t * t;
    for (let i = 0; i < 12; i++) {
      const theta = (i * Math.PI) / 6;
      const reach = (i % 2 ? 31 : 47) * (1 - (1 - t) ** 3);
      const x = Math.cos(theta),
        y = Math.sin(theta);
      for (let j = 0; j < 3; j++) {
        const d = reach * (1 - j * 0.13);
        ctx.fillStyle = j === 0 ? "#fff6af" : "#eb8129";
        ctx.fillRect(
          Math.round(x * d) - 2,
          Math.round(y * d + 9 * t * t) - 2,
          4,
          4,
        );
      }
    }
    spark(ctx, 0, 0, Math.ceil(15 * (1 - t)));
  }
  ctx.restore();
}
