import type { SheetClip } from "./clip";

type Context = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const { cos, sin, round, PI } = Math;
const ink = "#171421",
  shade = "#323043",
  steel = "#69748a",
  silver = "#b8c8d4",
  gold = "#eaab54";
const floor = 196;

// Tiempo, mano, ángulo de la hoja, desplazamiento del peto, inclinación.
// El giro empieza antes de la bajada del torso. La punta toca el piso
// a los 3700 ms y la empuñadura sigue descendiendo durante el frenado.
const keys = [
  [2520, 97, 139, 47, 0, 0, 0],
  [2690, 106, 138, 31, 1, 2, 2],
  [2830, 126, 129, 3, 2, 0, 0],
  [2970, 143, 108, -39, 1, -4, -4],
  [3120, 139, 88, -74, -3, -9, -7],
  [3260, 126, 79, -96, -5, -12, -9],
  [3350, 124, 78, -98, -6, -12, -9],
  [3430, 127, 80, -88, -5, -11, -8],
  [3510, 143, 88, -52, -2, -10, -5],
  [3570, 153, 98, 1, 1, -8, -3],
  [3630, 148, 110, 54, 4, -4, 0],
  [3670, 133, 122, 85, 6, 0, 3],
  [3700, 130, 132, 90, 7, 4, 6],
  [3780, 130, 149, 90, 9, 15, 13],
  [3910, 130, 144, 90, 8, 11, 10],
  [4140, 130, 146, 90, 9, 13, 12],
  [4460, 130, 144, 90, 8, 11, 10],
  [4610, 130, 147, 90, 10, 15, 14],
  [4730, 130, 143, 90, 7, 10, 9],
  [4860, 130, 135, 90, 2, 3, 4],
  [4950, 130, 119, 90, -3, -5, -4],
  [5040, 124, 111, 72, -6, -8, -6],
  [5130, 117, 126, 51, -4, 0, 0],
  [5270, 109, 155, 29, 1, 13, 8],
  [5420, 108, 176, 14, -4, 29, 13],
];

export function bladeTip(ms: number, scale: number) {
  const [, x, y, degrees] = sample(ms);
  const tip = along({ x, y }, (degrees * PI) / 180, 64);
  return {
    x: (tip.x - 126) * scale,
    y: 25 + Math.min(0, tip.y - floor) * scale,
  };
}

function sample(ms: number) {
  const end = keys.findIndex((k) => k[0] >= ms);
  if (end <= 0) return end === 0 ? keys[0] : keys[keys.length - 1];
  const a = keys[end - 1],
    b = keys[end];
  const t = (ms - a[0]) / (b[0] - a[0]);
  // Interpolación cúbica con tangentes nulas al invertir el movimiento.
  return a.map((v, i) => {
    const d = b[i] - v;
    const before = v - (keys[end - 2]?.[i] ?? v);
    const after = (keys[end + 1]?.[i] ?? b[i]) - b[i];
    const slope = (n: number) => (n * d > 0 ? (2 * n * d) / (n + d) : 0);
    return (
      v +
      d * t * t * (3 - 2 * t) +
      t * (1 - t) * ((1 - t) * slope(before) - t * slope(after))
    );
  });
}

function along(p: Point, a: number, r: number): Point {
  return { x: p.x + cos(a) * r, y: p.y + sin(a) * r };
}
function line(ctx: Context, p: Point, q: Point, w: number, color: string) {
  const n = Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y)));
  ctx.fillStyle = color;
  for (let i = 0; i <= n; i++) {
    const x = round(p.x + ((q.x - p.x) * i) / n),
      y = round(p.y + ((q.y - p.y) * i) / n);
    ctx.fillRect(x - (w >> 1), y - (w >> 1), w, w);
  }
}
function armor(ctx: Context, p: Point, q: Point, w: number) {
  line(ctx, p, q, w + 3, ink);
  line(ctx, p, q, w, shade);
  line(
    ctx,
    { x: p.x - 1, y: p.y - 2 },
    { x: q.x - 1, y: q.y - 2 },
    w - 3,
    steel,
  );
  line(ctx, { x: p.x - 2, y: p.y - 3 }, { x: q.x - 2, y: q.y - 3 }, 2, silver);
}
function arm(ctx: Context, shoulder: Point, hand: Point, side: number) {
  const length = Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y);
  const bend = Math.sqrt(Math.max(0, 24 ** 2 - length ** 2 / 4));
  const elbow = {
    x: (shoulder.x + hand.x) / 2 + side * bend * 0.85,
    y: (shoulder.y + hand.y) / 2 + bend * 0.55,
  };
  line(ctx, shoulder, elbow, 12, ink);
  line(ctx, shoulder, elbow, 8, "#4c4146");
  armor(ctx, shoulder, { x: shoulder.x + side * 2, y: shoulder.y + 3 }, 13);
  armor(ctx, elbow, hand, 9);
}

function sword(ctx: Context, grip: Point, a: number) {
  const guard = along(grip, a, 10),
    tip = along(grip, a, 64),
    normal = a + PI / 2;
  const across = (p: Point, n: number) => along(p, normal, n);
  const pommel = along(grip, a, -13);
  line(ctx, pommel, guard, 6, ink);
  line(ctx, pommel, guard, 3, "#934a30");
  line(ctx, pommel, pommel, 5, gold);
  for (let i = 0; i < 55; i++) {
    const p = along(guard, a, i),
      half = 4 * Math.min(1, (54 - i) / 11);
    line(ctx, across(p, -half), across(p, half), 2, ink);
  }
  for (let i = 0; i < 54; i++) {
    const p = along(guard, a, i),
      half = 4 * Math.min(1, (54 - i) / 11);
    if (half > 1) {
      line(ctx, across(p, -half + 1), p, 1, "#75809b");
      line(ctx, p, across(p, half - 1), 1, "#e0edf3");
    }
  }
  line(ctx, guard, along(tip, a, -3), 1, "#b1bed2");
  line(ctx, across(guard, -9), across(guard, 9), 5, ink);
  line(ctx, across(guard, -8), across(guard, 8), 3, gold);
  line(ctx, guard, guard, 3, "#ffeed1");
}

export function drawPlunge(ctx: Context, clip: SheetClip, ms: number) {
  const [, x, y, degrees, tx, ty, lean] = sample(ms);
  const grip = { x, y },
    a = (degrees * PI) / 180;
  const cols = clip.sheet.width / 256;
  function part(
    index: number,
    sx: number,
    sy: number,
    w: number,
    h: number,
    left = sx,
    top = sy,
    width = w,
    height = h,
  ) {
    ctx.drawImage(
      clip.sheet,
      (index % cols) * 256 + sx,
      Math.floor(index / cols) * 256 + sy,
      w,
      h,
      left,
      top,
      width,
      height,
    );
  }
  const kneel = Math.max(0, Math.min(1, (ms - 5100) / 320));
  const wind =
    Math.sin(ms * 0.014) * 3 + Math.max(0, 1 - Math.abs(ms - 3820) / 310) * 11;
  // La capa, botas, rostro y coraza conservan la textura original.
  ctx.save();
  ctx.translate(tx, ty * 0.6);
  ctx.translate(115, 124);
  const opening = Math.max(0, (2770 - ms) / 250);
  ctx.rotate((wind - lean * 0.5) * 0.019 + opening * 0.52 - kneel * 0.83);
  ctx.translate(-115, -124);
  part(89, 61, 110, 53, 48, 61, 110, 58, 48);
  ctx.restore();
  part(35, 91, 173, 61, 23, 91, 166, 61, 30);
  const hip = { x: 122 + tx * 0.5, y: 144 + ty * 0.52 };
  for (const side of [-1, 1]) {
    const foot = { x: side < 0 ? 101 : 136, y: 177 };
    const knee = {
      x: foot.x + side * 3 + kneel * (side < 0 ? -9 : -4),
      y: 165 + kneel * (side < 0 ? 20 : -5),
    };
    line(ctx, hip, knee, 17, ink);
    line(ctx, hip, knee, 13, shade);
    armor(ctx, knee, foot, 10);
    line(
      ctx,
      { x: knee.x - 4, y: knee.y - 1 },
      { x: knee.x + 4, y: knee.y },
      3,
      "#473139",
    );
    line(ctx, knee, knee, 3, gold);
  }
  const near = { x: 112 + tx, y: 111 + ty };
  const far = { x: 140 + tx, y: 112 + ty };
  const farGrip = along(grip, a, -6);
  const join =
    Math.min(1, Math.max(0, (ms - 2640) / 270)) *
    Math.min(1, Math.max(0, (5360 - ms) / 300));
  const second = {
    x: farGrip.x * join + (far.x + 9 - 13 * kneel) * (1 - join),
    y: farGrip.y * join + (far.y + 25 + 4 * kneel) * (1 - join),
  };
  arm(ctx, far, second, 1);
  ctx.save();
  ctx.translate(124 + tx, 135 + ty);
  ctx.rotate((lean * PI) / 180);
  ctx.translate(-124, -135);
  line(ctx, { x: 121, y: 129 }, { x: 120, y: 147 }, 25, ink);
  line(ctx, { x: 119, y: 133 }, { x: 116, y: 150 }, 15, shade);
  line(ctx, { x: 115, y: 141 }, { x: 112, y: 154 }, 2, "#ad7043");
  line(ctx, { x: 125, y: 142 }, { x: 122, y: 155 }, 2, "#976246");
  part(48, 114, 106, 25, 35, 109, 106, 30, 37);
  part(48, 119, 81, 31, 31);
  line(ctx, { x: 110, y: 140 }, { x: 133, y: 141 }, 5, "#39262c");
  line(ctx, { x: 124, y: 140 }, { x: 128, y: 140 }, 4, gold);
  ctx.restore();
  arm(ctx, near, grip, -1);
  part(48, 103, 103, 18, 17, near.x - 10, near.y - 8, 17, 16);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 256, floor);
  ctx.clip();
  sword(ctx, grip, a);
  ctx.restore();
  for (const hand of [second, grip])
    armor(ctx, hand, { x: hand.x + 1, y: hand.y + 1 }, 7);
  // El borde de la grieta oculta la punta aun con los efectos desactivados.
  if (ms >= 3700 && ms < 5390) {
    const spread =
      Math.min(1, (ms - 3700) / 95) * Math.min(1, (5390 - ms) / 320);
    for (const side of [-1, 1]) {
      line(
        ctx,
        { x: 129, y: 196 },
        { x: 130 + side * 12 * spread, y: 195 },
        4,
        ink,
      );
      line(
        ctx,
        { x: 130 + side * 11 * spread, y: 195 },
        { x: 130 + side * 20 * spread, y: 197 },
        2,
        ink,
      );
    }
  }
}
