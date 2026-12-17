const ivory = "#fffbe0";
const ice = "#92ecff";
const copper = "#e37b40";
const snap = (n: number) => 2 * Math.round(n / 2);

// The arc crosses the target at t = 0, then curls into the follow-through.
function slash(ctx: CanvasRenderingContext2D, ms: number, distance: number) {
  const head = (ms - 250) / 80;
  const tail = Math.max(-1, head - 1);
  if (tail >= 0.5) return;
  ctx.globalAlpha = Math.min(1, (370 - ms) / 80);
  const reach = Math.min(44, distance * 0.62);
  for (const color of ["#2489ae", ice, ivory]) {
    ctx.fillStyle = color;
    for (let i = -64; i <= 32; i++) {
      const t = i / 64;
      if (t < tail || t > head) continue;
      const x = snap(distance - reach * t * t);
      const y = snap(56 * t);
      const taper = Math.min(1, (t - tail) * 1.7, (0.5 - t) * 3);
      const width = 2 * Math.ceil(4 * taper);
      if (color === ivory) ctx.fillRect(x - width / 2, y, width / 2 + 2, 2);
      else if (color === ice) ctx.fillRect(x - width, y, width + 2, 2);
      else ctx.fillRect(x - width - 2, y, width + 4, 2);
    }
  }
}

function contact(ctx: CanvasRenderingContext2D, age: number) {
  const t = age / 180;
  ctx.globalAlpha = 1 - t * t;
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9 + 0.18;
    const reach = (i % 2 ? 24 : 38) * (1 - (1 - t) ** 3);
    for (let j = 2; j >= 0; j--) {
      const r = reach * (1 - j * 0.18 * (1 - t));
      ctx.fillStyle = j === 0 ? "#ffc07a" : copper;
      ctx.fillRect(
        snap(Math.cos(angle) * r) - 2,
        snap(Math.sin(angle) * r + t * t * 10) - 2,
        4,
        4,
      );
    }
  }
  const radius = 2 * Math.ceil(10 * (1 - age / 100));
  for (let r = radius; r > 0; r -= 4) {
    const half = 2 + (radius - r) / 2;
    ctx.fillStyle = r === radius ? ice : ivory;
    ctx.fillRect(-r, -half, r * 2, half * 2);
    ctx.fillRect(-half, -r, half * 2, r * 2);
  }
}

export function drawGoblinImpact(
  ctx: CanvasRenderingContext2D,
  ms: number,
  dx: number,
  dy: number,
  hit = true,
) {
  if (ms < 170 || ms >= 430 || (!dx && !dy)) return;
  const distance = Math.hypot(dx, dy);
  ctx.save();
  if (dx < 0) ctx.scale(-1, 1);
  ctx.rotate(Math.atan2(dy, Math.abs(dx)));
  slash(ctx, ms, distance);
  if (hit && ms >= 250) {
    ctx.translate(distance, 0);
    contact(ctx, ms - 250);
  }
  ctx.restore();
}
