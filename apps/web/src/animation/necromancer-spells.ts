import { drawClip, frameAt, type SheetClip } from "./clip";

type Pen = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const ink = "#23102f",
  violet = "#8537b7",
  lavender = "#ce83ff",
  jade = "#22ba9a",
  mint = "#8bffda",
  white = "#f1ffe0";
const unit = (v: number) => Math.min(1, Math.max(0, v));
const snap = (v: number) => Math.round(v / 2) * 2;

export const necromancerRelease = (action: string) =>
  action === "ultimate" ? 0.55 : action === "special" ? 0.44 : 0.4;
export const necromancerContact = (action: string) =>
  action === "ultimate" ? 0.76 : action === "special" ? 0.7 : 0.69;

function dot(g: Pen, x: number, y: number, color: string, w = 2, h = w) {
  g.fillStyle = color;
  g.fillRect(snap(x - w / 2), snap(y - h / 2), w, h);
}
function beam(
  g: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  color: string,
  w = 2,
) {
  const steps = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 2));
  for (let i = 0; i <= steps; i++)
    dot(g, x + ((u - x) * i) / steps, y + ((v - y) * i) / steps, color, w);
}
function glint(g: Pen, x: number, y: number, color: string, r: number) {
  dot(g, x, y, color, 2, r * 2);
  dot(g, x, y, color, r * 2, 2);
  dot(g, x, y, white, 4);
}
function ring(g: Pen, r: number, p: number, color: string, aspect = 1) {
  for (let i = 0; i < 72; i++) {
    if (i % 12 >= 10) continue;
    const a = (tau * i) / 72 + p;
    dot(g, r * cos(a), aspect * r * sin(a), color);
  }
}
function circle(g: Pen, x: number, y: number, r: number, p: number) {
  g.save();
  g.translate(x, y);
  ring(g, r, p, violet, 0.35);
  ring(g, r - 3, -p, lavender, 0.35);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + p;
    const ray = (t: number) => [r * cos(t), 0.35 * r * sin(t)] as const;
    beam(g, ...ray(a), ...ray(a + tau / 3), jade);
    dot(g, ...ray(a), white, 4);
  }
  g.restore();
}

const mask = [
  "...vvv...",
  ".vvwwwvv.",
  ".vwwwwwv.",
  "vwgggggwv",
  "vg..g..gv",
  "vg..g..gv",
  ".vgg.ggv.",
  "..vgggv..",
  "..vgvgv..",
];
function skull(g: Pen, x: number, y: number, size: number) {
  for (const [row, line] of mask.entries()) {
    for (let col = 0; col < line.length; col++) {
      const c = line[col];
      if (c === "." && (row < 4 || row > 6)) continue;
      dot(
        g,
        x + (col - 4) * size,
        y + (row - 4) * size,
        c === "v" ? ink : c === "w" ? white : c === "g" ? mint : violet,
        size,
      );
    }
  }
  dot(g, x - 2 * size, y, mint, size);
  dot(g, x + 2 * size, y, mint, size);
}

// La estela recorre la misma curva que la punta, incluso en un tiro vertical.
function bolt(g: Pen, a: Point, b: Point, p: number, action: string) {
  const basic = action === "basic",
    legions = action === "ultimate";
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = Math.max(1, Math.hypot(dx, dy));
  const head = (t: number) => {
    const v = unit(t);
    return {
      x: a.x + v * dx,
      y: a.y + v * dy - (basic ? 14 : 28) * sin(PI * v),
    };
  };
  for (let j = 14; j >= 0; j--) {
    const u = p - j * 0.028;
    if (u < 0 || u > 1) continue;
    const { x, y } = head(u);
    const size = 2 * Math.ceil((15 - j) / (legions ? 3 : 5));
    const wave = sin(u * tau * 2 + j * 0.36) * (legions ? 12 : 6);
    dot(g, x, y, violet, size + 2);
    dot(g, x, y, lavender, size);
    dot(g, x + (dy / d) * wave, y - (dx / d) * wave, mint, 4);
    if (legions) dot(g, x - (dy / d) * wave, y + (dx / d) * wave, white, 4);
  }
  if (p > 1) return;
  const { x, y } = head(p);
  if (basic) {
    beam(
      g,
      x - (6 * dx) / d,
      y - (6 * dy) / d,
      x + (10 * dx) / d,
      y + (10 * dy) / d,
      white,
      4,
    );
    glint(g, x, y, mint, 7);
  } else skull(g, x, y, legions ? 4 : 2);
}

function burst(g: Pen, p: number, action: string) {
  const basic = action === "basic",
    legion = action === "ultimate";
  const n = basic ? 9 : legion ? 26 : 14;
  const r = (basic ? 26 : legion ? 57 : 39) * Math.sqrt(p);
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n;
    const rx = r * cos(a),
      ry = r * sin(a);
    beam(
      g,
      rx,
      ry,
      rx * (0.68 + p * 0.32),
      ry * (0.68 + p * 0.32),
      i % 2 ? mint : lavender,
    );
    if (i % 3 === 0) dot(g, rx, ry, white, 4);
  }
  if (p < 0.32) glint(g, 0, 0, white, Math.round(24 * (1 - p / 0.32)));
  if (basic) return;
  circle(g, 0, 19, r, (p * PI) / 2);
  const rise = 1 - (1 - p) ** 3;
  const count = legion ? 5 : 1;
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + p;
    const x = (legion ? 38 : 6) * rise * sin(a);
    const y = 14 - rise * (legion ? 63 : 46) + cos(a) * 10;
    // Centellas, vértebras y halo acompañan a cada ánima.
    for (let j = 0; j < 6; j++) {
      const v = j / 6;
      const bx = x + sin(a + v * 3) * v * 14;
      const by = y + (20 - y) * v;
      dot(g, bx, by, violet, 12 - 2 * j);
      dot(g, bx, by, mint, 6 - (j % 3) * 2);
    }
    skull(g, x, y, legion ? 2 : 4);
    glint(g, x - 7, y - 9, lavender, 6);
  }
}

function focus(clip: SheetClip & { focus?: Point[] }, t: number, side: number) {
  const point =
    clip.focus?.[frameAt(clip.delays, Math.round(t * clip.duration))];
  return point
    ? {
        x: (point.x - 256 * clip.originX) * clip.scale * side,
        y: 25 + (point.y - 256 * clip.originY) * clip.scale,
      }
    : { x: side * 30, y: -64 };
}

export function drawNecromancer(
  canvas: HTMLCanvasElement,
  source: SheetClip,
  action: string,
  t: number,
  dx: number,
  dy: number,
  fx?: Pen,
  hit = true,
) {
  const body = canvas.getContext("2d");
  if (!body) return;
  const side = dx < 0 ? -1 : 1;
  body.clearRect(0, 0, canvas.width, canvas.height);
  body.save();
  body.imageSmoothingEnabled = false;
  body.translate(canvas.width / 2, canvas.height / 2);
  body.scale(side, 1);
  drawClip(body, source, Math.round(t * source.duration));
  body.restore();
  if (
    !fx ||
    t < 0.04 ||
    t >= 1 ||
    !["basic", "special", "ultimate"].includes(action)
  )
    return;
  const launch = necromancerRelease(action),
    impact = necromancerContact(action);
  const origin = focus(source, Math.min(t, launch), side);
  fx.save();
  fx.translate(fx.canvas.width / 2, fx.canvas.height / 2);
  if (t < launch) {
    const p = unit((t - 0.04) / (launch - 0.04));
    fx.globalAlpha = unit(p * 4);
    if (action === "ultimate") circle(fx, 0, 22, 16 + 30 * p, t * tau);
    fx.save();
    fx.translate(origin.x, origin.y);
    ring(fx, 16 - 9 * p, t * tau, lavender);
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8 + t * 10;
      const r = (1 - p) * 20 + 4;
      dot(fx, r * sin(a), r * cos(a), j % 2 ? mint : violet, 4);
    }
    glint(fx, 0, 0, mint, Math.round(4 + 9 * p));
    fx.restore();
  } else {
    const p = (t - launch) / (impact - launch);
    if (p < 1.4) {
      fx.globalAlpha = unit((1.4 - p) * 2.5);
      bolt(fx, origin, { x: dx, y: dy }, p, action);
    }
    if (hit && t >= impact) {
      const phase = unit((t - impact) / (1 - impact));
      fx.translate(dx, dy);
      fx.globalAlpha = unit((1 - phase) * 3);
      burst(fx, phase, action);
    }
  }
  fx.restore();
}
