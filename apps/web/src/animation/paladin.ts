import { judgment } from "./judgment";
import { drawClip, frameAt, type SheetClip } from "./clip";

type Context = CanvasRenderingContext2D;
const { cos, sin, PI, round, max, min } = Math;
const tau = PI * 2;
const clamp = (x: number) => max(0, min(1, x));
const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const windowAt = (t: number, a: number, b: number, c: number, d: number) =>
  ramp(t, a, b) * (1 - ramp(t, c, d));
const contact: Record<string, number> = {
  basic: 0.74,
  special: 0.61,
  ultimate: 0.536,
};

// La postura y el apoyo salen de las hojas originales. Las ráfagas
// incrustadas se sustituyen por los cuadros limpios del mismo movimiento.
function cleanFrame(action: string, n: number, count: number) {
  if (action === "basic") {
    if (n >= 18 && n < 28) return 28;
    if (n >= 40 && n < 51) return 51;
  }
  // Sostener la guardia y desandar el gesto inicial para conservar el escudo.
  if (action === "special") return min(n, 17, count - 1 - n);
  if (action === "ultimate") {
    if (n >= 62 && n < 97) return 60;
    if (n >= 103 && n < 205) return 102;
  }
  return n;
}

function finishArmor(ctx: Context, t: number, flip: number, glow: number) {
  const w = 170,
    h = 184;
  const x = (ctx.canvas.width - w) / 2,
    y = ctx.canvas.height / 2 - 140;
  const pixels = ctx.getImageData(x, y, w, h);
  const dst = pixels.data,
    src = dst.slice();
  for (let i = 0; i < src.length; i += 4) {
    if (!src[i + 3]) continue;
    const r = src[i],
      g = src[i + 1],
      b = src[i + 2];
    if (r + g + b < 84) continue;
    const u = (((i / 4) % w) - w / 2) * flip,
      v = Math.floor(i / 4 / w) - 140;
    const bevel =
      (src[i - 4 * w] < r * 0.62 ? 22 : 0) +
      (src[i + 4 * flip] < r * 0.54 ? 13 : 0);
    const gilt = r > g + 13 && g > b + 9;
    const steel = Math.abs(r - b) < 28 && g > 62;
    const sheen = max(
      0,
      1 - Math.abs(u + 0.32 * v + 12 - 56 * cos(tau * t)) / 8,
    );
    const edge = bevel + (steel || gilt ? 65 * sheen : 0);
    const reflected = glow * max(0, 1 - Math.hypot(u - 20, v + 25) / 80);
    dst[i] = r * (gilt ? 1.32 : 1.04) + edge * 0.95 + reflected * 74;
    dst[i + 1] = g * (gilt ? 1.22 : 1.07) + edge + reflected * 47;
    dst[i + 2] =
      b * (gilt ? 1.04 : 1.23) + edge * (gilt ? 0.58 : 1.08) + reflected * 9;
  }
  ctx.putImageData(pixels, x, y);
}

function dot(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x) - r, round(y) - r, r * 2, r * 2);
}
function star(ctx: Context, x: number, y: number, r: number) {
  if (r < 1) return;
  const s = round(r);
  dot(ctx, x, y, Math.ceil(s * 0.38), "#ffb344");
  ctx.fillStyle = "#ffffdd";
  ctx.fillRect(round(x) - s, round(y) - 1, s * 2, 2);
  ctx.fillRect(round(x) - 1, round(y) - s, 2, s * 2);
}

// Dos arcos recorren la cúpula en sentidos opuestos y se reúnen en el ápice.
function ward(ctx: Context, p: number, t: number) {
  if (p <= 0) return;
  ctx.save();
  ctx.translate(0, 19);
  ctx.globalAlpha = p;
  const r = 57 + 4 * sin(t * tau * 3),
    height = 126 + 3 * cos(t * tau * 3);
  const wash = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
  wash.addColorStop(0, "#ffad1700");
  wash.addColorStop(0.83, "#ffc84519");
  wash.addColorStop(1, "#ffe69466");
  ctx.save();
  ctx.scale(1, height / r);
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, r, PI, 2 * PI);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 176; i++) {
    const a = (tau * i) / 176;
    dot(ctx, r * cos(a), 10 * sin(a), 1, i % 4 === 0 ? "#fffdd4" : "#e79d44");
    if (i % 22 === 0) star(ctx, r * cos(a), 10 * sin(a), 4);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 110 * p; j++) {
      const a = (PI * j) / 220;
      const x = side * r * cos(a),
        y = -height * sin(a);
      dot(ctx, x, y, 2, "#dd8338");
      dot(ctx, x, y, 1, "#fff3a8");
      if (j % 22 === 0) star(ctx, x, y, 4 + 2 * sin(j + t * 55));
    }
  }
  for (let j = 0; j < 26; j++) {
    const u = (t * 3 + j * 0.618) % 1;
    const a = j * 2.4 + t * 5;
    ctx.globalAlpha = p * sin(u * PI);
    star(ctx, cos(a) * (r + 8) * (1 - 0.53 * u), -u * 135, 2 + (j % 3));
  }
  ctx.restore();
}
function impact(ctx: Context, x: number, y: number, t: number) {
  if (t < 0 || t >= 1) return;
  ctx.save();
  ctx.translate(x, y);
  const radius = 32 * (1 - (1 - t) ** 3);
  ctx.globalAlpha = 1 - t * t;
  for (let j = 0; j < 120; j++) {
    const a = (j * tau) / 120;
    const r = radius * (1 + 0.08 * cos(a * 8));
    dot(ctx, r * cos(a), r * sin(a), 2, "#e98028");
    dot(ctx, r * cos(a), r * sin(a), 1, "#fff3a8");
    if (j % 10 === 0)
      star(ctx, 1.25 * r * cos(a), 1.25 * r * sin(a), 6 * (1 - t));
  }

  ctx.globalAlpha = 1 - t;
  star(ctx, 0, 0, 26 * (1 - t) ** 2);
  dot(ctx, 0, 0, 3, "#fffde2");
  ctx.restore();
}

let previewPose: HTMLCanvasElement | undefined;
export function drawPaladin(
  canvas: HTMLCanvasElement,
  original: HTMLCanvasElement | null,
  clip: SheetClip,
  action: string,
  t: number,
  target: { x: number; y: number },
  effects: boolean,
) {
  const x = (target.x - 4) * 70,
    y = (target.y - 2) * 70;
  if (action === "ultimate" && effects) {
    const fx = canvas.getContext("2d");
    if (!fx) return;
    if (!previewPose) {
      previewPose = document.createElement("canvas");
      previewPose.width = previewPose.height = 384;
    }
    fx.clearRect(0, 0, canvas.width, canvas.height);
    renderPaladin(previewPose, clip, action, t, x, y, fx);
    fx.save();
    fx.globalCompositeOperation = "destination-over";
    fx.drawImage(
      previewPose,
      (canvas.width - previewPose.width) / 2,
      (canvas.height - previewPose.height) / 2,
    );
    fx.restore();
    return;
  }
  renderPaladin(
    canvas,
    clip,
    action,
    t,
    x,
    y,
    effects
      ? (canvas.getContext("2d", { willReadFrequently: true }) ?? undefined)
      : undefined,
    true,
    original,
  );
}

export function renderPaladin(
  canvas: HTMLCanvasElement,
  clip: SheetClip,
  action: string,
  t: number,
  x: number,
  y: number,
  fx?: Context,
  hit = true,
  original?: HTMLCanvasElement | null,
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const flip = x < 0 ? -1 : 1;
  const cx = canvas.width / 2,
    cy = canvas.height / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!Object.hasOwn(contact, action)) {
    if (original) ctx.drawImage(original, 0, 0);
    else {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(flip, 1);
      ctx.imageSmoothingEnabled = false;
      drawClip(ctx, clip, Math.round(t * clip.duration));
      ctx.restore();
    }
    finishArmor(ctx, t, flip, 0);
    return;
  }
  const basic = action === "basic",
    ultimate = action === "ultimate";
  const ms = t * clip.duration;
  const n = frameAt(clip.delays, ms);
  const focus = ultimate
    ? windowAt(t, 0.25, 0.3, 0.39, 0.409)
    : windowAt(t, 0.16, 0.42, 0.69, 0.86);
  const slam = basic
    ? windowAt(t, 0.25, 0.32, 0.37, 0.46) + windowAt(t, 0.66, 0.72, 0.76, 0.88)
    : 0;
  const brace = ultimate ? windowAt(t, 0.42, 0.45, 0.48, 0.56) : 0;
  ctx.save();
  ctx.translate(
    cx + round(x * 0.22 * slam),
    cy + round(y * 0.26 * slam + brace * 3),
  );
  ctx.scale(flip, 1);
  ctx.imageSmoothingEnabled = false;
  drawClip(ctx, clip, ms, cleanFrame(action, n, clip.delays.length));
  ctx.restore();
  const reflection = ultimate
    ? windowAt(t, 0.53, 0.55, 0.59, 0.66) + windowAt(t, 0.66, 0.68, 0.72, 0.81)
    : focus;
  finishArmor(ctx, t, flip, fx ? reflection : 0);
  if (!fx) return;
  drawEffects(fx, action, t, x, y, focus, hit);
  if (ultimate && t >= 0.425 && fx !== ctx) {
    // La onda pasa detrás del escudo en el visor y en la capa de Phaser.
    fx.save();
    fx.globalCompositeOperation = "destination-out";
    fx.drawImage(canvas, fx.canvas.width / 2 - cx, fx.canvas.height / 2 - cy);
    fx.restore();
  }
}
function drawEffects(
  ctx: Context,
  action: string,
  t: number,
  x: number,
  y: number,
  focus: number,
  hit: boolean,
) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  if (action === "ultimate") {
    judgment(ctx, t, focus);
  } else if (action === "special") {
    ward(ctx, focus, t);
    for (const side of [-1, 1]) {
      pulse(ctx, t, 70 * side, 0, contact.special);
      pulse(ctx, t, 0, 70 * side, contact.special);
    }
  } else {
    if (!hit) x += (x < 0 ? -1 : 1) * 38;
    const arrival = contact.basic;
    const u = ramp(t, arrival - 0.075, arrival);
    if (u > 0 && t < arrival + 0.06) {
      const sx = x < 0 ? -42 : 42,
        sy = -30;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(y - sy, x - sx));
      const d = Math.hypot(y - sy, x - sx);
      ctx.globalAlpha = 1 - ramp(t, arrival, arrival + 0.06);
      for (let i = -30; i <= 30; i++) {
        const a = i / 29,
          rad = sin(u * PI * 0.84) * 30;
        const px = d * u - rad * (1 - cos(a)),
          py = rad * sin(a);
        dot(ctx, px, py, 3, "#ff9d32");
        dot(ctx, px + 1, py, 2, "#ffffd5");
        if (i % 10 === 0) star(ctx, px - 5, py, 4);
      }
      ctx.restore();
    }
    if (hit) impact(ctx, x, y, (t - arrival) / 0.2);
  }
  ctx.restore();
}
function pulse(ctx: Context, t: number, x: number, y: number, arrival: number) {
  const u = ramp(t, arrival - 0.15, arrival);
  if (u > 0 && u < 1) {
    for (let j = 0; j < 10; j++) {
      const k = Math.max(0, u - j * 0.034);
      dot(ctx, x * k, y * k, j < 4 ? 3 : 2, j < 4 ? "#fffed0" : "#ffba44");
    }
    star(ctx, x * u, y * u, 10);
  }
  impact(ctx, x, y, (t - arrival) / 0.18);
}
