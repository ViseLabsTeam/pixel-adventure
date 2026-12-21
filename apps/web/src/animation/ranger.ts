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
const lowerBowFrame = 159;

function shotFrame(clip: SheetClip, t: number) {
  // Al convertir de progreso a ms, 2040 / 4050 * 4050 queda justo por
  // debajo del cambio de cuadro. Usar la misma tolerancia en pose y haz.
  return frameAt(clip.delays, clip.duration * (t + Number.EPSILON));
}

// Los proyectiles del GIF tapan la mano. Reponer el antebrazo y el arco
// desde la misma hoja, conservando el movimiento del pelo y la capa.
function releasePose(
  ctx: Context,
  clip: SheetClip,
  action: string,
  frame: number,
) {
  // Límites de cada fragmento en la celda de 256 px. Redondear los bordes
  // comunes para que no queden costuras al escalar o reflejar la pose.
  const x = (u: number) => round((u - 256 * clip.originX) * clip.scale);
  const y = (v: number) => 25 + round((v - 256 * clip.originY) * clip.scale);
  function part(n: number, left: number, right: number, top = 0, bottom = 256) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x(left), y(top), x(right) - x(left), y(bottom) - y(top));
    ctx.clip();
    drawClip(ctx, clip, 0, n);
    ctx.restore();
  }

  if (action === "basic") {
    part(frame, 0, frame <= 69 ? 171 : 256);
  } else if (action === "special" && frame <= 75) {
    part(frame, 0, 144);
    part(75, 144, 169);
  } else if (action === "ultimate" && frame < lowerBowFrame) {
    // El cuadro 153 conserva la cuerda suelta y el 137 la empuñadura.
    const elbow = frame < 144 ? 131 : 121;
    part(frame, 0, elbow);
    part(153, elbow, 142);
    part(137, 142, 165, 0, 166);
    part(153, 142, 150, 166);
  } else if (action === "ultimate" && frame <= 179) {
    // El 160 es el primer cuadro de retroceso alineado con el arco bajo
    // del 179. Evitar las chispas incrustadas por encima del antebrazo.
    part(Math.max(frame, 160), 0, 110);
    part(179, 110, 126, 114);
    part(179, 126, 142, 97);
  } else {
    part(frame, 0, 175);
  }
}

function actor(ctx: Context, t: number, flip: number) {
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
  lowered: boolean,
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
    let { x, y } = path(tail + v * (u - tail));
    if (lowered) {
      // Tras el impacto, solo la base del haz sigue el arco al bajar.
      const weight = Math.max(0, 1 - (v * length) / Math.min(48, length));
      x += (7 - start.x) * weight;
      y += (-27 - start.y) * weight;
    }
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
  const shot = Object.hasOwn(arrows, action)
    ? arrows[action as keyof typeof arrows]
    : undefined;
  const ms = clip.duration * t;
  const frame = shot ? shotFrame(clip, t) : frameAt(clip.delays, round(ms));
  const released = shot && frame >= shot.release;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (original && !released) ctx.drawImage(original, 0, 0);
  else {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(flip, 1);
    ctx.imageSmoothingEnabled = false;
    if (released) releasePose(ctx, clip, action, frame);
    else drawClip(ctx, clip, ms, frame);
  }
  ctx.restore();
  actor(ctx, t, flip);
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
    const lowered =
      shot === arrows.ultimate && shotFrame(clip, t) >= lowerBowFrame;
    for (const lane of shot === arrows.special ? [-1, 1, 0] : [0]) {
      fly(
        ctx,
        shot,
        end,
        u,
        lane,
        Math.max(0, after),
        route.length > 1,
        lowered,
      );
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
