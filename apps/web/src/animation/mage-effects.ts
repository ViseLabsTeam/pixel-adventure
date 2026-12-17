type Point = { x: number; y: number };
type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const colors = {
  basic: ["#d84e16", "#ff872f", "#ffc076", "#fff3d7"],
  special: ["#386dab", "#79acf0", "#bfdeff", "#f5fcff"],
  ultimate: ["#092348", "#1679e2", "#71c5ff", "#ffffff"],
};

function offset(p: Point, angle: number, r: number) {
  return { x: p.x + r * Math.cos(angle), y: p.y + r * Math.sin(angle) };
}

function dot(ctx: Brush, p: Point, color: string, r = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(
    2 * Math.round(p.x / 2) - r,
    2 * Math.round(p.y / 2) - r,
    2 * r,
    2 * r,
  );
}

function line(ctx: Brush, a: Point, b: Point, color: string, r = 1) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
  for (let i = 0; i <= n; i++) {
    const t = i / (n || 1);
    dot(ctx, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, color, r);
  }
}

function flame(
  ctx: Brush,
  p: Point,
  angle: number,
  size: number,
  phase: number,
) {
  const palette = colors.basic;
  function ember(center: Point, radius: number, color: string) {
    ctx.fillStyle = color;
    for (let y = 1 - radius; y < radius; y += 2) {
      const half = Math.round(Math.sqrt(radius * radius - y * y));
      ctx.fillRect(
        Math.round(center.x) - half,
        Math.round(center.y) + y - 1,
        half * 2,
        2,
      );
    }
  }
  // Build the border first so the overlapping tongues form a single flame.
  for (let layer = 0; layer < 4; layer++) {
    const r = size * [1.1, 0.94, 0.69, 0.43][layer];
    for (const side of [-1, 0, 1]) {
      const length = side ? 1.6 + side * 0.35 * Math.sin(phase) : 2.5;
      for (let i = 8; i >= 0; i--) {
        const ratio = i / 8;
        const bend = side * 0.42 + Math.sin(phase + ratio * 6 + side) * 0.18;
        const pos = offset(p, angle + bend, r * length * ratio);
        ember(pos, Math.max(1, Math.round(r * (1 - ratio))), palette[layer]);
      }
    }
  }
}

function crystal(ctx: Brush, p: Point, angle: number, length: number) {
  const palette = colors.special;
  const tip = offset(p, angle, length);
  for (let i = -3; i <= 3; i++) {
    const ridge = offset(
      offset(p, angle, length * 0.42),
      angle + Math.PI / 2,
      i * length * 0.08,
    );
    const color = palette[i === -3 ? 0 : i < 0 ? 1 : 2];
    line(ctx, p, ridge, color);
    line(ctx, ridge, tip, color);
  }
  line(ctx, p, tip, palette[3]);
}

function bolt(ctx: Brush, a: Point, b: Point, phase: number) {
  const palette = colors.ultimate;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  if (distance < 2) return;
  const n = Math.max(3, Math.round(distance / 12));
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const base = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    return offset(
      base,
      angle + Math.PI / 2,
      Math.sin(t * Math.PI) *
        Math.sin(phase + i * 7.7) *
        Math.min(10, distance / 3),
    );
  });
  for (let i = 2; i < n; i += 3) {
    const branch = offset(
      points[i],
      angle + (i % 2 ? 1 : -1),
      Math.min(14, distance / 2),
    );
    for (const r of [2, 1]) {
      line(ctx, points[i], branch, palette[r === 2 ? 1 : 3], r);
      line(ctx, branch, offset(branch, angle, 9), palette[r === 2 ? 1 : 2], r);
    }
  }
  for (const [index, r] of [5, 4, 2, 1].entries()) {
    for (let i = 1; i <= n; i++)
      line(ctx, points[i - 1], points[i], palette[index], r);
  }
}

// After the first bolt lands, conduct it through the ordered target cells.
export function drawLightningChain(ctx: Brush, t: number, route: Point[]) {
  if (t < 0.78 || t >= 0.99 || route.length < 2) return;
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  const phase = Math.floor(t * 88);
  for (let i = 1; i < route.length; i++) {
    const start = route[i - 1],
      end = route[i];
    const elapsed = ((t - 0.78) * (route.length - 1)) / 0.115 - (i - 1);
    if (elapsed < 0) break;
    const u = Math.min(1, elapsed);
    const tip = {
      x: start.x + (end.x - start.x) * u,
      y: start.y + (end.y - start.y) * u,
    };
    ctx.globalAlpha = Math.min(1, (0.99 - t) / 0.07);
    bolt(ctx, start, tip, phase + i);
    dot(ctx, tip, colors.ultimate[2], 6);
    dot(ctx, tip, colors.ultimate[3], 3);
    if (u < 1) break;
    for (let j = 0; j < 5; j++)
      bolt(
        ctx,
        end,
        offset(end, (tau * j) / 5 + i, 17 + 6 * Math.sin(phase + j)),
        phase + j,
      );
  }
  ctx.restore();
}

// The association of the three elements with the spells is provisional.
export function drawMageEffects(
  ctx: Brush,
  action: string,
  t: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  hit = true,
) {
  if (!hit && t >= 0.78) return;
  if (t < 0.3 || t >= 0.96 || !Object.hasOwn(colors, action)) return;
  const palette = colors[action as keyof typeof colors];
  const start = { x, y },
    end = { x: dx, y: dy };
  const angle = Math.atan2(dy - y, dx - x);
  const phase = Math.floor(t * 65);
  ctx.save();
  if (t < 0.52) {
    const charge = (t - 0.3) / 0.22;
    ctx.globalAlpha = Math.min(1, charge * 4);
    for (let i = 0; i < 10; i++) {
      const spin = tau * (i / 10 + charge);
      const radius = 10 + 25 * ((i / 10 + 1 - charge) % 1);
      const p = offset(start, spin, radius);
      dot(ctx, p, palette[i % 3], 2);
      dot(ctx, offset(p, spin + 0.6, -4), palette[3]);
    }
    const size = 2 + charge * 9;
    if (action === "basic") flame(ctx, start, -Math.PI / 2, size, phase);
    if (action === "special")
      for (let i = 0; i < 6; i++)
        crystal(ctx, start, charge + (i * tau) / 6, size * 1.5);
    if (action === "ultimate")
      for (let i = 0; i < 4; i++)
        bolt(
          ctx,
          start,
          offset(start, (i * tau) / 4 + charge * 4, size * 1.7),
          phase + i,
        );
    dot(ctx, start, palette[3], Math.ceil(size * 0.4));
  } else if (t < 0.78) {
    const progress = (t - 0.52) / 0.26;
    const point = (u: number) => ({
      x: x + (dx - x) * u,
      y:
        y +
        (dy - y) * u -
        (action === "basic" ? Math.sin(u * Math.PI) * 20 : 0),
    });
    const p = point(progress);
    if (action === "ultimate") {
      bolt(ctx, start, p, phase);
      dot(ctx, p, palette[2], 5);
      dot(ctx, p, palette[3], 3);
    } else {
      for (let i = 16; i > 0; i--) {
        const u = progress - i * 0.018;
        if (u < 0) continue;
        const opacity = 1 - i / 17;
        ctx.globalAlpha = opacity * 0.24;
        dot(ctx, point(u), palette[1], Math.ceil(7 * opacity));
        ctx.globalAlpha = opacity;
        const mote = offset(
          point(u),
          angle + Math.PI / 2,
          Math.sin(phase * 0.6 + i * 0.5) * i * 0.7,
        );
        if (action === "special" && i % 3 === 0)
          crystal(ctx, mote, angle + Math.sin(i) * 0.45, 9);
        else dot(ctx, mote, palette[i % 3], 2);
      }
      ctx.globalAlpha = 1;
      if (action === "basic") {
        const behind = point(Math.max(0, progress - 0.03));
        const tail =
          progress === 0
            ? angle + Math.PI
            : Math.atan2(behind.y - p.y, behind.x - p.x);
        flame(ctx, p, tail, 13, phase);
      } else {
        for (const side of [-1, 1])
          crystal(ctx, offset(p, angle + side * 1.9, 14), angle, 13);
        crystal(ctx, offset(p, angle, -18), angle, 34);
      }
    }
  } else {
    const age = (t - 0.78) / 0.18;
    const burst = 1 - (1 - age) ** 3;
    ctx.globalAlpha = 1 - age * age;
    if (action === "ultimate" && age < 0.45) bolt(ctx, start, end, phase);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      const radius = burst * (i % 2 ? 23 : 38);
      const p = offset(end, a, radius);
      if (action === "basic") {
        p.y -= age * age * 14;
        flame(ctx, p, -Math.PI / 2, Math.ceil(8 * (1 - age)), phase + i);
      } else if (action === "special") {
        crystal(
          ctx,
          offset(end, a, radius * age * 0.75),
          a,
          radius * (1 - age * 0.65),
        );
      } else if (i % 2 === 0) bolt(ctx, end, p, phase + i);
      dot(ctx, offset(end, a, radius + 6), palette[2], 2);
    }
    const flash = Math.round(18 * (1 - age) ** 3);
    if (flash > 0) {
      line(
        ctx,
        offset(end, 0, flash),
        offset(end, Math.PI, flash),
        palette[3],
        2,
      );
      line(
        ctx,
        offset(end, Math.PI / 2, flash),
        offset(end, -Math.PI / 2, flash),
        palette[3],
        2,
      );
    }
  }
  ctx.restore();
}
