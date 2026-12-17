type Context = CanvasRenderingContext2D;
const { sin, cos, PI, round, min, max, floor } = Math;
const white = "#fffde1",
  gold = "#ffba44",
  amber = "#f47620";
const clamp = (x: number) => min(1, max(0, x));
function pixel(
  ctx: Context,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x) - size, round(y) - size, size * 2, size * 2);
}
function flare(ctx: Context, x: number, y: number, r: number) {
  if (r < 1) return;
  for (let j = -floor(r); j <= r; j++) {
    const w = max(1, round(r * 0.55 * (1 - Math.abs(j) / r) ** 4));
    ctx.fillStyle = white;
    ctx.fillRect(round(x) - w, round(y) + j, w * 2, 1);
  }
  ctx.fillRect(round(x - r * 0.7), round(y) - 1, round(r * 1.4), 2);
}

function lightning(ctx: Context, t: number, p: number) {
  if (!p) return;
  const tick = floor(t * 145);
  ctx.save();
  ctx.translate(0, -89);
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * PI) / 9 + tick * 0.09,
      r = (27 + 14 * sin(i * 13 + tick)) * p;
    const sx = cos(a) * 24,
      sy = sin(a) * 8 + sx * 0.19;
    for (const size of [3, 1]) {
      ctx.globalAlpha = p * (size === 1 ? 1 : 0.55);
      for (let j = 0; j <= 52; j++) {
        const u = j / 52,
          bend =
            sin(u * PI) * (sin(12 * u + tick + i) * 6 + sin(33 * u + i) * 3);
        const x = sx + r * u * cos(a) - bend * sin(a);
        const y = sy + r * u * sin(a) + bend * cos(a);
        pixel(ctx, x, y, size, size === 1 ? "#ecffff" : "#419aff");
        if (j === 52 && size === 1) flare(ctx, x, y, 3 + 3 * sin(i + tick));
      }
    }
  }
  ctx.restore();
}

// Una corona elíptica de segmentos dentados. La altura máxima deja margen
// para las puntas en el visor de 350 px y en la textura del tablero.
function wave(ctx: Context, u: number, index: number) {
  if (u < 0 || u >= 1) return;
  const grow = 1 - (1 - u) ** 3,
    radius = 124 * grow,
    height = 171 * grow;
  const fade = clamp((1 - u) * 3);
  ctx.save();
  ctx.globalAlpha = fade;
  const erosion = clamp((u - 0.54) * 2.3);
  const rays = [];
  for (let j = 0; j <= 440; j++) {
    const a = (PI * j) / 440;
    const noise = sin(77 * a + 12 * u) * sin(161 * a - 8 * u);
    if (erosion > 0 && sin(18 * a + index) + noise * 0.8 < erosion * 3 - 1.25)
      continue;
    const crest =
      1 + grow * (0.078 * max(0, cos(12 * a + index)) ** 30 + 0.01 * noise);
    const thickness =
      (1 - u) ** 1.6 *
      (0.43 + 0.38 * max(0, cos(31 * a + index)) ** 12 + 0.06 * noise);
    rays.push({ x: radius * cos(a), y: -height * sin(a), crest, thickness, j });
  }
  for (const [outer, inner, color] of [
    [1, 0.68, amber],
    [0.68, 0.28, gold],
    [0.28, 0.14, "#ffe995"],
    [0.14, 0, white],
  ] as const) {
    for (const { x, y, crest, thickness, j } of rays) {
      for (
        let k = crest - thickness * outer;
        k < crest - thickness * inner;
        k += 0.016
      )
        pixel(ctx, x * k, y * k, 2, color);
      if (!inner && (j + index * 10) % 55 === 0)
        flare(ctx, x * crest, y * crest, 8 * fade);
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) * PI) / 9;
    for (let j = 0; j < 42; j++) {
      const k = 1 - j * 0.011,
        kink = sin(j * 0.65 + i + u * 12) * 3 + sin(j * 0.23) * 4;
      pixel(
        ctx,
        radius * cos(a) * k + sin(a) * kink,
        -height * sin(a) * k + cos(a) * kink,
        1,
        j > 31 ? gold : white,
      );
    }
  }
  // Anillos de suelo y fragmentos de luz expulsados hacia afuera.
  for (let i = 0; i < 480; i++) {
    const a = (i * PI) / 240;
    const ripple = sin(a * 16 + u * 20) * 3;
    if (u > 0.48 && sin(29 * a) < (u - 0.48) * 3 - 1) continue;
    const x = (radius + ripple) * cos(a),
      y = radius * 0.18 * sin(a);
    pixel(ctx, x, y, 3, amber);
    pixel(ctx, x, y - 1, 1, white);
  }
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1,
      v = clamp((u - (i % 5) * 0.018) * 1.65);
    if (!v || v >= 1) continue;
    const speed = 60 + 85 * (0.5 + 0.5 * sin(i * 44 + index));
    const h = 12 + 66 * (0.5 + 0.5 * cos(i * 7));
    for (let j = 0; j <= 12; j++) {
      const w = max(0, v - 0.009 * j);
      const x = side * (18 + speed * w),
        y = -4 * h * w * (1 - w) + 8 * sin(i);
      pixel(ctx, x, y, j > 7 ? 1 : 2, j > 4 ? amber : white);
      if (j === 0 && i % 3 === 0) flare(ctx, x, y, 6 * (1 - v));
    }
  }
  ctx.restore();
}

export function judgment(ctx: Context, t: number, focus: number) {
  lightning(ctx, t, focus);
  if (t < 0.425 || t > 0.9) return;
  ctx.save();
  ctx.translate(0, 23);
  const age = t - 0.425;
  ctx.globalAlpha = clamp((0.89 - t) * 9);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      length = (55 + 38 * cos(i * 3)) * clamp(age * 16);
    for (let j = 0; j < length; j++) {
      const x = j * cos(a),
        y = j * sin(a) * 0.24 + sin(j * 0.39 + i) * 2;
      pixel(ctx, x, y, 2, "#36283a");
      if (j > 12 && t > 0.52) pixel(ctx, x, y, 1, gold);
    }
    const u = clamp(age * 7 - (i % 4) * 0.06),
      x = (35 + i * 4) * cos(a) * u;
    const y = 12 * sin(a) * u - 4 * u * (1 - u) * (25 + i * 2);
    pixel(ctx, x, y, 4, "#3b3442");
    pixel(ctx, x - 1, y - 1, 3, "#877776");
    pixel(ctx, x - 1, y - 3, 1, "#e0be94");
  }
  ctx.globalAlpha = 1;
  wave(ctx, (t - 0.536) / 0.132, 0);
  wave(ctx, (t - 0.664) / 0.148, 1);
  for (let i = 0; i < 54; i++) {
    const u = (t - 0.54 - (i % 11) * 0.018) / 0.165;
    if (u < 0 || u >= 1) continue;
    const a = i * 2.4,
      x = cos(a) * (86 + u * 48) + sin(u * 8 + i) * 5,
      y = -u * (83 + 57 * cos(i)) + 12 * sin(a);
    ctx.globalAlpha = sin(PI * u);
    pixel(ctx, x, y, 2, gold);
    flare(ctx, x, y, 5 * sin(PI * u));
  }
  ctx.restore();
}
