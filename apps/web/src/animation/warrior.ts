import { drawClip, type SheetClip } from "./clip";
import { drawFury } from "./warrior-fury";
import { drawFuryEffects } from "./fury-effects";

export const strikes: Record<string, string> = {
  basic: "Corte de espada",
  special: "Corte furioso",
  ultimate: "Furia desatada",
};
type Context = CanvasRenderingContext2D;
const { sin, cos, PI, round } = Math;

// Usar las poses limpias de corte.gif. Los cuadros con arcos blancos ya
// incrustados se sustituyen por la misma guardia o extensión sin estela.
function stance(t: number) {
  const frame = Math.min(191, Math.floor(t * 192));
  if (frame < 76 || frame >= 110) return frame;
  if (frame < 78) return 103;
  if (frame < 89) return 86;
  if (frame < 94) return 127;
  if (frame < 102) return 75;
  return frame === 102 ? 102 : frame === 103 ? 103 : 110;
}

function polish(ctx: Context, t: number, flip: number, heat: number) {
  const w = 224,
    h = 210,
    left = ctx.canvas.width / 2 - w / 2,
    top = ctx.canvas.height / 2 - 152;
  const image = ctx.getImageData(left, top, w, h);
  const data = image.data;
  const original = data.slice();
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2],
      l = (r + 2 * g + b) / 4;
    if (l < 26) continue;
    const x = (((i / 4) % w) - w / 2) * flip,
      y = Math.floor(i / 4 / w) - 152;
    const edge =
      (original[i - w * 4] < r * 0.62 ? 1 : 0) +
      (original[i + flip * 4] < r * 0.54 ? 0.6 : 0);
    const metal = b >= r - 6 && Math.abs(g - b) < 36;
    const cape = r > g * 1.55 && b > g * 0.8;
    // El barrido sobre acero sigue las facetas del peto y la hoja.
    const shine = metal
      ? Math.max(0, 1 - Math.abs(x + y * 0.38 + 14 + 55 * cos(2 * PI * t)) / 7)
      : 0;
    const key = metal ? 1.13 : 1.05;
    const light = edge * (metal ? 29 : 15) + shine * 50;
    const ember = heat * Math.max(0, 1 - Math.hypot(x - 44, y + 20) / 85);
    data[i] = r * key + light * 0.84 + (cape ? 15 : 0) + ember * 95;
    data[i + 1] = g * key + light + (metal ? 3 : 0) + ember * 34;
    data[i + 2] = b * key + light * 1.15 + (metal ? 13 : 0) + ember * 4;
  }
  ctx.putImageData(image, left, top);
}

function pixel(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x) - r, round(y) - r, 2 * r, 2 * r);
}

// Estela afilada con dos filos y una segunda pasada más fina.
function sweep(ctx: Context, t: number, fire: boolean, reverse: boolean) {
  if (t < 0 || t > 1) return;
  const s = reverse ? -1 : 1;
  const head = -1.25 + 2.45 * Math.min(1, t * 1.6);
  ctx.globalAlpha = Math.min(1, (1 - t) * 3);
  for (let i = 68; i >= 0; i--) {
    const u = i / 68,
      a = head - u * 1.95;
    if (a < -1.25) continue;
    const r = 55 + 8 * sin(u * PI);
    const x = 15 + r * cos(a),
      y = sin(a) * r * 0.7 * s;
    const width = round(5 * (1 - u)) + 1;
    pixel(ctx, x, y, width, fire ? "#ef521b" : "#91aeca");
    pixel(ctx, x + 1, y, Math.max(1, width - 2), fire ? "#ffb336" : "#f2fbff");
    if (i < 38) pixel(ctx, x + 3, y, 1, "#fffbe2");
    if (i > 10 && i < 56)
      pixel(
        ctx,
        x + 6 * cos(a),
        y + 6 * sin(a) * s,
        1,
        fire ? "#ffdc72" : "#ffffff",
      );
    if (fire && i % 4 === 0)
      pixel(ctx, x + sin(i) * 10, y - 18 * t, 2, "#ff8824");
  }
  ctx.globalAlpha = 1;
}

function burst(ctx: Context, t: number, fire: boolean) {
  if (t < 0 || t >= 1) return;
  const spread = 1 - (1 - t) ** 3;
  const radius = 35;
  ctx.globalAlpha = 1 - t * t;
  for (let n = 0; n < 20; n++) {
    const a = (2 * PI * n) / 20;
    const d = radius * spread * (0.65 + 0.35 * Math.abs(sin(n * 13)));
    for (let j = 0; j < 4; j++) {
      const x = (d - j * 2) * cos(a),
        y = (d - j * 2) * sin(a) + t * t * 16;
      pixel(
        ctx,
        x,
        y,
        j < 2 ? 2 : 1,
        fire ? (j ? "#ff8426" : "#ffe595") : j ? "#88b6ec" : "#f6ffff",
      );
    }
  }
  const core = Math.ceil(12 * (1 - t) ** 4);
  ctx.fillStyle = fire ? "#ffc44a" : "#b7e5ff";
  for (let y = -core; y <= core; y++) {
    const half = core - Math.abs(y);
    ctx.fillRect(-half, y, 2 * half + 1, 1);
  }
  ctx.fillStyle = "#fffdf1";
  ctx.fillRect(-2 * core, -2, 4 * core, 4);
  ctx.fillRect(-2, -2 * core, 4, 4 * core);
  ctx.globalAlpha = 1;
}

export function drawWarriorPose(
  canvas: HTMLCanvasElement,
  pose: SheetClip,
  action: string,
  t: number,
  dx: number,
  dy: number,
  effects: boolean,
  original?: HTMLCanvasElement,
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const cx = canvas.width / 2,
    cy = canvas.height / 2;
  const flip = dx < 0 ? -1 : 1;
  const attacking = Object.hasOwn(strikes, action),
    fire = action === "special";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!attacking) {
    if (original) ctx.drawImage(original, 0, 0);
    else {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(cx, cy);
      ctx.scale(flip, 1);
      drawClip(ctx, pose, Math.round(t * pose.duration));
      ctx.restore();
    }
    polish(ctx, t, flip, 0);
    return;
  }
  if (action === "ultimate") {
    drawFury(ctx, pose, t, flip);
    polish(ctx, t, flip, effects && t > 0.47 && t < 0.7 ? 0.5 : 0);
    return;
  }
  const lunge = Math.max(0, 1 - Math.abs(t - 0.55) / 0.085);
  const heat =
    fire && effects
      ? Math.max(0, Math.min(1, (t - 0.19) * 6, (0.81 - t) * 6))
      : 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx + round(dx * 0.15 * lunge), cy + round(dy * 0.26 * lunge));
  ctx.scale(flip, 1);
  drawClip(ctx, pose, 0, stance(t));
  ctx.restore();
  polish(ctx, t, flip, heat);
  return heat;
}

export function drawWarriorEffects(
  ctx: Context,
  pose: SheetClip,
  action: string,
  t: number,
  dx: number,
  dy: number,
  hit: boolean,
  heat = 0,
) {
  if (action === "ultimate") {
    drawFuryEffects(
      ctx,
      t * pose.duration,
      pose.duration,
      dx,
      dy,
      pose.scale,
      hit,
    );
    return;
  }
  const fire = action === "special";
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  if (fire && heat > 0) {
    ctx.globalAlpha = heat;
    for (let i = 0; i < 23; i++) {
      const u = (t * 6 + i * 0.382) % 1;
      const x = sin(i * 5) * 30 + sin(8 * u + i) * 3;
      pixel(ctx, x, 22 - 85 * u, round(2 - u), i % 3 ? "#ff8c25" : "#ffe98e");
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.rotate(Math.atan2(dy, dx));
  // Reservar el torso y la cara al pasar el filo sobre la guardia.
  ctx.beginPath();
  ctx.rect(35, -75, 70, 150);
  ctx.clip();
  sweep(ctx, (t - 0.39) / 0.08, fire, false);
  sweep(ctx, (t - 0.455) / 0.075, fire, true);
  sweep(ctx, (t - 0.514) / 0.11, fire, false);
  ctx.restore();
  ctx.translate(dx, dy);
  if (hit) burst(ctx, (t - 0.55) / 0.11, fire);
  ctx.restore();
}

export function drawWarrior(
  canvas: HTMLCanvasElement,
  original: HTMLCanvasElement,
  pose: SheetClip,
  action: string,
  t: number,
  target: { x: number; y: number },
  effects: boolean,
) {
  const dx = (target.x - 4) * 70,
    dy = (target.y - 2) * 70;
  const heat = drawWarriorPose(
    canvas,
    pose,
    action,
    t,
    dx,
    dy,
    effects,
    original,
  );
  const ctx = canvas.getContext("2d");
  if (ctx && effects && Object.hasOwn(strikes, action))
    drawWarriorEffects(ctx, pose, action, t, dx, dy, true, heat);
}
