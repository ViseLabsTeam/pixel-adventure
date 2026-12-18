import { drawClip, frameAt, type SheetClip } from "./clip";

type Pen = CanvasRenderingContext2D;
type Hero = "druid" | "bard";
type Point = { x: number; y: number };
const tau = Math.PI * 2;
const round = (value: number) => Math.round(value / 2) * 2;
const unit = (value: number) => Math.min(1, Math.max(0, value));
const ease = (t: number) => 1 - (1 - unit(t)) ** 3;

// Píxeles lógicos de dos puntos, como los proyectiles del mago.
function pixel(ctx: Pen, x: number, y: number, color: string, w = 2, h = w) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x - w / 2), round(y - h / 2), w, h);
}

function stroke(ctx: Pen, a: Point, b: Point, color: string, w = 2) {
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    pixel(ctx, a.x + t * (b.x - a.x), a.y + t * (b.y - a.y), color, w);
  }
}

function star(ctx: Pen, x: number, y: number, color: string, n: number) {
  const size = round(n);
  pixel(ctx, x, y, color, 2, size * 2);
  pixel(ctx, x, y, color, size * 2, 2);
  if (size > 6) pixel(ctx, x, y, color, 6);
  pixel(ctx, x, y, "#ffffd4", 4);
}

function ring(
  ctx: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  aspect: number,
) {
  const steps = Math.ceil((tau * r) / 2);
  for (let i = 0; i < steps; i++) {
    const angle = (tau * i) / steps;
    pixel(
      ctx,
      x + Math.cos(angle) * r,
      y + Math.sin(angle) * r * aspect,
      color,
    );
  }
}

function note(ctx: Pen, x: number, y: number, color: string) {
  pixel(ctx, x, y, "#602349", 12, 8);
  pixel(ctx, x + 4, y - 8, "#602349", 6, 18);
  pixel(ctx, x + 7, y - 14, "#602349", 10, 8);
  pixel(ctx, x + 10, y - 11, "#602349", 6);
  pixel(ctx, x, y - 1, color, 8, 6);
  pixel(ctx, x - 2, y - 2, "#ffffdc", 4, 2);
  pixel(ctx, x + 4, y - 8, color, 2, 14);
  pixel(ctx, x + 6, y - 14, color, 6, 4);
  pixel(ctx, x + 10, y - 12, color, 4);
}

// Doble faceta y nervio claro. Las mismas formas sirven de hojas, espinas y pétalos.
function blade(
  ctx: Pen,
  x: number,
  y: number,
  angle: number,
  length: number,
  radius: number,
  colors: readonly string[],
) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const point = (t: number, d: number) => ({
    x: x + c * t - s * d,
    y: y + s * t + c * d,
  });
  const base = { x, y },
    tip = point(length, 0);
  for (let k = 0; k < radius * 2; k++) {
    const d = (k % 2 ? 1 : -1) * (radius - Math.floor(k / 2));
    const mid = point(length * 0.43, d);
    const edge = k < 2;
    const color = colors[edge ? 0 : d < 0 ? 1 : 2];
    stroke(ctx, base, mid, color, edge ? 4 : 2);
    stroke(ctx, mid, tip, color, edge ? 4 : 2);
  }
  stroke(ctx, base, tip, colors[3]);
}

const green = ["#0d4f40", "#47da96", "#148474", "#c1ff96"] as const;
const petal = ["#913461", "#ffad91", "#e15b7e", "#fff2bd"] as const;
const gold = ["#852959", "#ffda72", "#f17f4e", "#ffffcf"] as const;

function thorns(ctx: Pen, p: number) {
  const reach = ease(p * 1.6);
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 + 0.15;
    const offset = 5 + 24 * p;
    blade(
      ctx,
      Math.cos(a) * offset,
      Math.sin(a) * offset - 16,
      a,
      reach * (1 - p) * (i % 2 ? 27 : 40),
      3,
      green,
    );
  }
  if (p < 0.55) star(ctx, 0, -16, "#70ffcb", 16 * (1 - p / 0.55));
}

function roots(ctx: Pen, p: number) {
  const grow = ease(p * 1.55);
  ring(ctx, 0, 16, grow * 36, "#d7ba68", 0.29);
  for (const side of [-1, 1]) {
    // Los rizos se cierran sobre los pies y crecen por ambos flancos.
    const height = 74 * grow;
    const vx = (h: number) => side * (21 * Math.cos(0.126 * h) + 0.1 * h);
    for (const [extra, color] of [
      [5, "#143d2d"],
      [2, "#228361"],
      [-1, "#47bf70"],
      [-4, "#d4ff83"],
    ] as const) {
      for (let h = 0; h < height; h++) {
        const w = 7 - (3 * h) / height;
        pixel(
          ctx,
          vx(h) + side * extra * 0.33,
          18 - h,
          color,
          Math.max(2, round(w + extra)),
          extra === -4 ? 2 : 4,
        );
      }
    }
    for (let h = 8; h < height; h += 12) {
      const x = vx(h),
        y = 18 - h;
      if (h % 24 === 20) blade(ctx, x, y, x < 0 ? -2.46 : -0.68, 15, 4, green);
      else blade(ctx, x, y, side > 0 ? -1.2 : -2, 8, 2, gold);
    }
    blade(ctx, vx(height), 18 - height, side > 0 ? -2.1 : -1, 12, 3, green);
  }
  for (let i = 0; i < 13; i++) {
    const t = unit(p * 1.4 - (i % 4) * 0.07);
    pixel(
      ctx,
      Math.cos(i * 2.4) * (25 + 29 * t),
      16 - ((i % 3) + 2) * 8 * Math.sin(t * Math.PI),
      i % 2 ? "#fdd282" : "#a46a3d",
      t < 0.6 ? 4 : 2,
    );
  }
}

function blossom(ctx: Pen, p: number) {
  const open = ease(p * 1.6),
    lift = 24 * open;
  ring(ctx, 0, 14, open * 58, "#56fabb", 0.32);
  for (let layer = 0; layer < 2; layer++) {
    const radius = ease(p * 1.9 - layer * 0.22) * (layer ? 34 : 58);
    if (!radius) continue;
    for (let i = 0; i < 8; i++) {
      const angle = (i * tau) / 8 + (layer * tau) / 16 + 0.32 * (1 - open);
      blade(
        ctx,
        0,
        -12 - lift,
        angle,
        radius,
        layer ? 6 : 8,
        layer ? petal : green,
      );
    }
  }
  star(ctx, 0, -12 - lift, "#ffc94d", 10 + 13 * Math.sin(Math.PI * p));
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18 + 0.6 * p;
    const r = open * (58 + (i % 3) * 8);
    const x = r * Math.cos(a),
      y = -14 - lift + r * 0.6 * Math.sin(a);
    if (i % 3 === 0) blade(ctx, x, y, a + p, 10, 2, petal);
    else star(ctx, x, y, i % 2 ? "#9cffbd" : "#ffbcd4", 3 + (i % 4));
  }
}

function pluck(ctx: Pen, p: number) {
  const r = ease(p) * 38;
  ring(ctx, 0, -16, r, "#ffbc57", 0.83);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6 + p * 0.8;
    const x = r * Math.cos(a),
      y = -14 + r * Math.sin(a) * 0.75;
    if (i % 2 === 0) note(ctx, x, y, "#ffd673");
    else star(ctx, x, y, "#ff7c94", 6);
  }
}

function anthem(ctx: Pen, p: number) {
  const reach = ease(p * 1.4);
  // Las notas suben por dos grupos de cuerdas a modo de alas.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const width = (68 - i * 10) * reach;
      for (let x = 0; x < width; x += 2) {
        const y = 7 - i * 5 - 27 * p - (x / width) ** 2 * 34;
        pixel(ctx, x * side, y, i % 2 ? "#ffbb5b" : "#ffdca1");
      }
      if (width > 18 && i % 2 === 0)
        note(
          ctx,
          side * width,
          -20 - i * 5 - 27 * p,
          i ? "#fff290" : "#7fefff",
        );
    }
  }
  star(ctx, 0, -15, "#ff9c58", 16 - 9 * p);
  ring(ctx, 0, 8, reach * 46, "#ffad57", 0.36);
}

function thunder(ctx: Pen, p: number) {
  const reach = ease(p * 1.65);
  // Dos ondas concéntricas y ramificaciones irregulares de electricidad.
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const r = (i % 2 ? 78 : 90) * reach;
    const x = Math.cos(a) * r,
      y = -16 + Math.sin(a) * r * 0.72;
    const path = Array.from({ length: 8 }, (_, j) => {
      const q = j / 7;
      const arc = reach * Math.sin(q * Math.PI) * Math.sin(3 * j + 2 * i) * 11;
      return {
        x: x * q - Math.sin(a) * arc,
        y: -16 + (y + 16) * q + Math.cos(a) * arc,
      };
    });
    if (p < 0.64) {
      ctx.save();
      ctx.globalAlpha *= unit((0.64 - p) * 3);
      for (const [width, color] of [
        [8, "#8c4190"],
        [4, "#ff885c"],
        [2, "#fff3aa"],
      ] as const)
        for (let j = 1; j < path.length; j++)
          stroke(ctx, path[j - 1], path[j], color, width);
      ctx.restore();
    }
    if (r > 28) note(ctx, x, y, i % 2 ? "#ffda7e" : "#86f4ff");
  }
  for (let i = 0; i < 2; i++) {
    const q = unit(p * 1.45 - i * 0.29);
    if (q <= 0 || q >= 1) continue;
    const r = ease(q) * 98;
    ctx.save();
    ctx.globalAlpha *= 1 - q * q;
    ring(ctx, 0, -16, r, "#ff7090", 0.75);
    ring(ctx, 0, -16, r - 4, "#ffe694", 0.75);
    ctx.restore();
  }
  star(ctx, 0, -16, "#ffad46", 19 - 14 * p);
}

// Desde el primer cuadro hasta el instante de soltar, coordenadas en píxeles
// del cristal de Elyra y la boca del laúd respecto del centro de su casilla.
const anchors = {
  druid: {
    basic: [
      [20, -53],
      [18, -56],
      [15, -59],
      [17, -57],
      [32, -57],
    ],
    special: [
      [20, -53],
      [18, -55],
      [16, -57],
      [15, -59],
      [17, -57],
      [27, -56],
      [34, -55],
    ],
    ultimate: [
      [20, -53],
      [20, -55],
      [18, -56],
      [15, -60],
      [12, -63],
      [13, -67],
      [12, -70],
      [18, -73],
      [24, -76],
      [28, -81],
    ],
  },
  bard: {
    basic: [
      [5, -27],
      [5, -27],
      [3, -27],
      [1, -29],
      [1, -27],
      [6, -23],
    ],
    special: [
      [5, -27],
      [5, -27],
      [5, -25],
      [5, -25],
      [5, -25],
      [0, -27],
      [-2, -28],
      [2, -26],
    ],
    ultimate: [
      [5, -27],
      [5, -27],
      [5, -27],
      [5, -25],
      [5, -25],
      [3, -25],
      [6, -23],
      [7, -21],
      [0, -26],
      [6, -21],
      [8, -19],
      [-2, -26],
      [-4, -28],
      [-6, -29],
      [-2, -26],
      [2, -24],
    ],
  },
} as const;
function launchPoint(
  hero: Hero,
  action: Attack,
  source: SheetClip,
  t: number,
  side: number,
) {
  const points = anchors[hero][action];
  const index = frameAt(source.delays, Math.round(t * source.duration));
  const [x, y] = points[Math.min(index, points.length - 1)];
  return { x: x * side, y };
}

export const bardRelease = { basic: 0.42, special: 0.48, ultimate: 0.66 };
export const druidRelease = 0.4;
export const supportRelease = (hero: Hero, action: string) =>
  hero === "druid"
    ? druidRelease
    : action === "ultimate"
      ? bardRelease.ultimate
      : action === "special"
        ? bardRelease.special
        : bardRelease.basic;
export const supportContact = (hero: Hero, action: string) =>
  0.72 + (supportRelease(hero, action) - 0.4) * 0.46;

const impacts = {
  druid: { basic: thorns, special: roots, ultimate: blossom },
  bard: { basic: pluck, special: anthem, ultimate: thunder },
};
type Attack = keyof typeof impacts.druid;

function charge(
  ctx: Pen,
  nature: boolean,
  action: Attack,
  p: number,
  origin: Point,
) {
  const { x, y } = origin;
  const color = nature ? "#6effb3" : "#ffd360";
  const ultimate = action === "ultimate";
  const count = ultimate ? 8 : 4;
  const radius = (1 - p) * (ultimate ? 34 : 20) + 6;
  for (let i = 0; i < count; i++) {
    const angle = (i * tau) / count + (nature ? 1 : -1) * p * 3.5;
    const xx = x + Math.cos(angle) * radius,
      yy = y + Math.sin(angle) * radius * 0.68;
    if (i % 2 === 0 || !ultimate) star(ctx, xx, yy, color, 3);
    else if (nature) blade(ctx, xx, yy, angle + 1.5, 9, 2, green);
    else note(ctx, xx, yy, i === 1 ? "#88edff" : color);
  }
  if (ultimate) {
    const r = 18 + 24 * ease(p);
    ring(ctx, 0, 20, r, color, 0.29);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8 + p * 1.4;
      const xx = Math.cos(a) * r,
        yy = 20 + Math.sin(a) * r * 0.29;
      star(ctx, xx, yy, nature ? "#f8ff95" : "#ff849b", 4);
      const h = (p * 2.7 + i * 0.39) % 1;
      pixel(ctx, xx, yy - 44 * h, color, 2, 4);
    }
  }
  star(ctx, x, y, color, 4 + 10 * p * p);
}

// El frente y la estela siguen la misma parábola. La posición inicial se
// fija al soltar, incluso mientras el gesto vuelve al reposo.
function flight(
  ctx: Pen,
  nature: boolean,
  action: Attack,
  p: number,
  from: Point,
  target: Point,
  hit: boolean,
) {
  const basic = action === "basic";
  const ultimate = action === "ultimate";
  const { x: x0, y: y0 } = from;
  const dx = target.x - x0 + (hit ? 0 : target.x < 0 ? -32 : 32);
  const dy = target.y - y0 - (nature && action === "special" ? -12 : 16);
  const arc = nature && action === "special" ? -16 : ultimate ? 28 : 15;
  const angle = Math.atan2(dy, dx);
  const point = (q: number) => {
    const u = unit(q);
    return { x: x0 + dx * u, y: y0 + dy * u - arc * Math.sin(u * Math.PI) };
  };
  const tail = basic ? 0.24 : 0.42;
  for (let i = 27; i >= 0; i--) {
    const q = p - (i * tail) / 27;
    if (q < 0 || q > 1) continue;
    const { x, y } = point(q);
    const gain = 1 - i / 28;
    ctx.globalAlpha = gain;
    pixel(ctx, x, y, nature ? "#107565" : "#b84477", ultimate ? 10 : 6);
    pixel(ctx, x, y, nature ? "#85ffab" : "#ffe599", 4);
    if (!basic) {
      const offset = 9 * Math.sin(q * 16) * Math.sin(q * Math.PI);
      for (const side of [-1, 1]) {
        const sx = x - Math.sin(angle) * offset * side,
          sy = y + Math.cos(angle) * offset * side;
        pixel(
          ctx,
          sx,
          sy,
          nature ? "#bef792" : side < 0 ? "#ff8b68" : "#96eeff",
          2,
        );
        if (i === 15 && nature)
          blade(ctx, sx, sy, angle + side * 2, 9, 2, ultimate ? petal : green);
      }
    }
    if (!nature && i > 0 && i % 9 === 0 && !basic)
      note(ctx, x, y + (i === 18 ? 10 : -10), "#ffe599");
  }
  ctx.globalAlpha = 1;
  if (p > 1) return;
  const { x, y } = point(p);
  if (nature) {
    const tangent = Math.atan2(dy - arc * Math.PI * Math.cos(p * Math.PI), dx);
    blade(
      ctx,
      x - 20 * Math.cos(tangent),
      y - 20 * Math.sin(tangent),
      tangent,
      20,
      4,
      green,
    );
    star(ctx, x, y, ultimate ? "#ffadb2" : "#99ffb2", ultimate ? 11 : 5);
  } else {
    note(ctx, x, y, ultimate ? "#8bfff7" : "#ffdf7b");
    star(ctx, x + 5, y - 13, "#ffe16d", 5);
  }
}

// El tablero usa dos texturas. El visor puede dibujar ambas capas en un mismo lienzo.
export function drawSupport(
  hero: Hero,
  canvas: HTMLCanvasElement,
  source: SheetClip,
  action: string,
  t: number,
  dx: number,
  dy: number,
  fx?: Pen,
  hit = true,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const side = dx < 0 ? -1 : 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(side, 1);
  drawClip(ctx, source, Math.round(t * source.duration));
  ctx.restore();
  if (
    !fx ||
    t < 0.08 ||
    t >= 1 ||
    (action !== "basic" && action !== "special" && action !== "ultimate")
  )
    return;
  const nature = hero === "druid";
  const release = supportRelease(hero, action),
    contact = supportContact(hero, action);
  const origin = launchPoint(hero, action, source, Math.min(t, release), side);
  fx.save();
  fx.translate(fx.canvas.width / 2, fx.canvas.height / 2);
  if (t < release + 0.07) {
    const p = unit((t - 0.08) / (release - 0.08));
    fx.globalAlpha = unit(4 * p) * unit((release + 0.07 - t) / 0.07);
    charge(fx, nature, action, p, origin);
    fx.globalAlpha = 1;
  }
  if (t >= release && t <= contact + 0.15)
    flight(
      fx,
      nature,
      action,
      (t - release) / (contact - release),
      origin,
      { x: dx, y: dy },
      hit,
    );
  if (hit && t >= contact) {
    const p = unit((t - contact) / (1 - contact));
    fx.translate(dx, dy);
    fx.globalAlpha = unit((1 - p) * 3);
    impacts[hero][action](fx, p);
  }
  fx.restore();
}
