import { drawClip, frameAt, type SheetClip } from "./clip";

type Context = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const { sin, cos, PI, round } = Math;
const arrows = {
  basic: { release: 60, contact: 0.79, color: "#ffac47", rim: "#ffdd90" },
  special: { release: 60, contact: 0.79, color: "#32afff", rim: "#9fffee" },
  ultimate: { release: 138, contact: 0.81, color: "#446bfc", rim: "#75edff" },
};
type Shot = (typeof arrows)[keyof typeof arrows];

// El arco y las manos permanecen en la capa del actor. Desde la suelta,
// quitar las flechas horizontales que ya vienen grabadas en cada GIF.
function separate(
  action: string,
  frame: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
) {
  if (action === "basic") return frame >= 60 && frame <= 69 && x > 171;
  if (action === "special")
    return (
      frame >= 60 &&
      frame < 88 &&
      (x > 174 || (x > 159 && b > r + 20 && b > 95))
    );
  if (action !== "ultimate" || frame < 138 || frame > 181) return false;
  if (frame <= 168)
    return x > 144 || (x > 129 && y < 155 && (b > r + 24 || r > 195));
  return x > 167 || (x > 120 && y > 90 && y < 126 && (b > r + 24 || r > 195));
}

function actor(
  ctx: Context,
  clip: SheetClip,
  action: string,
  t: number,
  flip: number,
) {
  const frame = frameAt(clip.delays, clip.duration * t);
  const size = 256 * clip.scale;
  const width = Math.min(ctx.canvas.width, 288),
    height = Math.min(ctx.canvas.height, 288);
  const left = ctx.canvas.width / 2 - width / 2,
    top = ctx.canvas.height / 2 - height / 2;
  const image = ctx.getImageData(left, top, width, height);
  const p = image.data;
  const source = p.slice();
  const glint = 54 * cos(t * 2 * PI);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const x = (((i / 4) % width) - width / 2 + 0.5) * flip;
    const y = Math.floor(i / 4 / width) - height / 2 + 0.5;
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2];
    if (
      separate(
        action,
        frame,
        256 * (clip.originX + x / size),
        256 * (clip.originY + (y - 25) / size),
        r,
        g,
        b,
      )
    ) {
      p[i + 3] = 0;
      continue;
    }
    if (Math.max(r, g, b) < 32) continue;
    const edge =
      source[i - 4 * width + 3] < 120 || source[i + flip * 4 + 3] < 120;
    const silver = b > 132 && r > 109;
    const gold = r > g && g > b + 12;
    const light =
      (edge ? 24 : 0) +
      (silver || gold
        ? 42 * Math.max(0, 1 - Math.abs(x + y * 0.24 - glint) / 8)
        : 0);
    p[i] = r * 1.04 + light + (gold ? 16 : 0);
    p[i + 1] = g * 1.09 + light + (b > r ? 7 : 0);
    p[i + 2] = b * 1.12 + light + (silver ? 8 : 0);
  }
  ctx.putImageData(image, left, top);
  // En la ulti la descarga cubre por completo el arco entre estos cuadros.
  if (action === "ultimate" && frame >= 138 && frame <= 168) {
    ctx.save();
    ctx.translate(11, -49);
    for (let i = -24; i <= 24; i++) {
      const x = round(10 * cos(i / 16));
      ctx.fillStyle = "#35263b";
      ctx.fillRect(x - 2, i, 5, 1);
      ctx.fillStyle = i % 7 === 0 ? "#fff1a3" : "#c48a45";
      ctx.fillRect(x - 1, i, 2, 1);
    }
    ctx.restore();
  }
}

function spark(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x) - r, round(y) - r, 2 * r, 2 * r);
}

// Las tres trayectorias de la especial parten de la misma mano y convergen
// en el centro elegido, incluso al disparar hacia arriba o abajo.
function fly(
  ctx: Context,
  shot: Shot,
  end: Point,
  u: number,
  lane: number,
  after: number,
  piercing: boolean,
) {
  const beam = shot === arrows.ultimate;
  const start = beam ? { x: 22, y: -49 } : { x: 35, y: -48 };
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const side = lane * Math.min(32, length * 0.19);
  const bendX = (-dy / length) * side + (end.x === 0 ? 22 : 0);
  const bendY = (dx / length) * side - (beam ? 0 : 6);
  function path(f: number) {
    if (piercing) {
      // Align with the caster-to-cell ray once clear of the bow.
      const hand = Math.max(0, 1 - (f * Math.max(end.x, Math.abs(end.y))) / 70);
      return { x: end.x * f + start.x * hand, y: end.y * f + start.y * hand };
    }
    const arc = 4 * f * (1 - f);
    return {
      x: start.x + dx * f + bendX * arc,
      y: start.y + dy * f + bendY * arc,
    };
  }
  const tip = path(u);
  const tail = beam ? 0 : Math.max(0, u - 54 / length);
  ctx.save();
  const fade = Math.max(0, 1 - after / 0.09);
  const steps = Math.ceil((u - tail) * length * 1.5);
  for (let j = 0; j < steps; j++) {
    const v = j / steps;
    const { x, y } = path(tail + v * (u - tail));
    const r = beam
      ? round(4 + 3 * sin(v * PI) + sin(14 * v + after * 100))
      : 1 + round(v * 2);
    ctx.globalAlpha = fade * (beam ? 0.42 : 0.25) * v;
    spark(ctx, x, y, r + 3, shot.color);
    ctx.globalAlpha = fade * (beam ? 1 : v);
    spark(ctx, x, y, r, shot.rim);
    if (beam) spark(ctx, x, y, Math.max(1, r - 2), "#f5ffff");
  }
  if (after === 0) {
    ctx.globalAlpha = 1;
    ctx.translate(tip.x, tip.y);
    const behind = path(Math.max(0, u - 0.01));
    ctx.rotate(
      piercing
        ? Math.atan2(tip.y - behind.y, tip.x - behind.x)
        : Math.atan2(
            dy + 4 * (1 - 2 * u) * bendY,
            dx + 4 * (1 - 2 * u) * bendX,
          ),
    );
    ctx.fillStyle = "#202040";
    ctx.fillRect(-29, -2, 25, 4);
    ctx.fillStyle = shot.rim;
    ctx.fillRect(-29, -1, 25, 2);
    for (let i = 0; i <= 5; i++) {
      ctx.fillStyle = shot.color;
      ctx.fillRect(-30 + i, -5 + i, 6, 2);
      ctx.fillRect(-30 + i, 3 - i, 6, 2);
      ctx.fillStyle = "#fffbea";
      ctx.fillRect(-2 * i - 1, -i, 2, 2 * i + 1);
    }
  }
  ctx.restore();
}

function burst(ctx: Context, shot: Shot, end: Point, age: number) {
  if (age < 0 || age >= 1) return;
  ctx.save();
  ctx.translate(end.x, end.y);
  const radius =
    shot === arrows.ultimate ? 28 : shot === arrows.special ? 25 : 19;
  ctx.globalAlpha = 1 - age * age;
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    const d = (1 - (1 - age) ** 3) * radius * (i % 2 ? 0.68 : 1);
    spark(ctx, cos(a) * d, sin(a) * d, 2, shot.color);
    spark(ctx, cos(a) * d, sin(a) * d, 1, shot.rim);
  }
  const n = Math.ceil(radius * (1 - age) ** 3);
  ctx.fillStyle = shot.rim;
  for (let y = -n; y <= n; y++) {
    const w = round((n - Math.abs(y)) * 0.65);
    ctx.fillRect(-w, y, 2 * w + 1, 1);
  }
  ctx.fillStyle = "#fffef4";
  ctx.fillRect(-n, -2, 2 * n, 5);
  ctx.fillRect(-2, -n, 5, 2 * n);
  ctx.restore();
}

export function drawRangerPose(
  canvas: HTMLCanvasElement,
  clip: SheetClip,
  action: string,
  t: number,
  dx: number,
  original?: HTMLCanvasElement,
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const flip = dx < 0 ? -1 : 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (original) ctx.drawImage(original, 0, 0);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(flip, 1);
  if (!original) {
    ctx.imageSmoothingEnabled = false;
    const ms = clip.duration * t;
    // El disparo y su máscara cambian de cuadro en el mismo instante.
    drawClip(ctx, clip, Object.hasOwn(arrows, action) ? ms : round(ms));
  }
  actor(ctx, clip, action, t, flip);
  ctx.restore();
}

export function drawRangerEffects(
  ctx: Context,
  clip: SheetClip,
  action: string,
  t: number,
  dx: number,
  dy: number,
  hit = true,
  route: Point[] = [],
) {
  if ((!dx && !dy) || !Object.hasOwn(arrows, action)) return;
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(dx < 0 ? -1 : 1, 1);
  const shot = arrows[action as keyof typeof arrows];
  const end = { x: Math.abs(dx), y: dy };
  if (!hit) {
    if (Math.abs(dx) > Math.abs(dy)) end.y -= 32;
    else end.x += 32;
  }
  const release =
    clip.delays.slice(0, shot.release).reduce((a, b) => a + b, 0) /
    clip.duration;
  const u = Math.min(1, (t - release) / (shot.contact - release));
  const after = t - shot.contact;
  if (u >= 0 && (after < 0 || (shot === arrows.ultimate && after < 0.09))) {
    for (const lane of shot === arrows.special ? [-1, 1, 0] : [0]) {
      fly(ctx, shot, end, u, lane, Math.max(0, after), route.length > 1);
    }
  }
  if (hit && route.length > 1 && shot === arrows.ultimate) {
    for (let i = 0; i < route.length - 1; i++) {
      const point = route[i];
      const contact =
        release + ((shot.contact - release) * (i + 1)) / route.length;
      ctx.save();
      ctx.translate(Math.abs(point.x), point.y);
      ctx.scale(0.6, 0.6);
      burst(ctx, shot, { x: 0, y: 0 }, (t - contact) / 0.085);
      ctx.restore();
    }
  }
  if (hit)
    burst(ctx, shot, end, after / (shot === arrows.ultimate ? 0.095 : 0.135));
  ctx.restore();
}

export function drawRanger(
  canvas: HTMLCanvasElement,
  original: HTMLCanvasElement,
  clip: SheetClip,
  action: string,
  t: number,
  target: Point,
  effects: boolean,
) {
  const dx = (target.x - 4) * 70,
    dy = (target.y - 2) * 70;
  drawRangerPose(canvas, clip, action, t, dx, original);
  const ctx = canvas.getContext("2d");
  if (effects && ctx) drawRangerEffects(ctx, clip, action, t, dx, dy);
}
