import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import plan from "../packages/content/moon-sanctuary.json" with { type: "json" };

// Una celda de la matriz equivale a una losa completa, sin margen ni perspectiva.
const { grid, tileSize: T, exit, trees, medallions, fountain } = plan;
const W = grid[0].length * T,
  H = grid.length * T;
if (
  T !== 32 ||
  grid.some((row) => row.length * T !== W || /[^~.+*=#o]/.test(row))
)
  throw Error("Plano del santuario incompatible");
const floor = (x, y) => (grid[y]?.[x] ?? "~") !== "~";
const rgba = Buffer.alloc(W * H * 4, 255);
const color = (n) => [n >> 16, (n >> 8) & 255, n & 255];
const palette = (...a) => a.map(color);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
let seed = 73481;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (n) => Math.floor(rand() * n);
function put(x, y, c, a = 1) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (x + y * W) * 4;
  for (let k = 0; k < 3; k++)
    rgba[i + k] = Math.min(
      255,
      Math.max(0, Math.round(rgba[i + k] + (c[k] - rgba[i + k]) * a)),
    );
}
function rect(x, y, w, h, c, a) {
  for (let i = 0; i < h; i++)
    for (let j = 0; j < w; j++) put(x + j, y + i, c, a);
}
function ellipse(x, y, rx, ry, c, a = 1) {
  for (let i = -Math.floor(ry); i <= ry; i++) {
    const dx = Math.round(rx * Math.sqrt(1 - (i * i) / ry ** 2));
    rect(x - dx, y + i, dx * 2 + 1, 1, c, a);
  }
}
function line(x, y, xx, yy, c, a = 1) {
  const n = Math.ceil(Math.max(Math.abs(x - xx), Math.abs(y - yy), 1));
  for (let i = 0; i <= n; i++)
    put(x + ((xx - x) * i) / n, y + ((yy - y) * i) / n, c, a);
}
function glow(x, y, rx, ry, c, strength = 1) {
  x = Math.round(x);
  y = Math.round(y);
  for (let i = -ry; i <= ry; i++)
    for (let j = -rx; j <= rx; j++) {
      const f =
        strength *
        Math.max(0, 1 - Math.sqrt((j / rx) ** 2 + (i / ry) ** 2)) ** 2;
      if (f <= 0 || x + j < 0 || x + j >= W || y + i < 0 || y + i >= H)
        continue;
      const idx = (x + j + W * (y + i)) * 4;
      for (let k = 0; k < 3; k++)
        rgba[idx + k] = Math.min(255, rgba[idx + k] + Math.round(c[k] * f));
    }
}

const [night, ink, deep, sea, aqua, ice, gold, light, bronze] = palette(
  0x080d24,
  0x121533,
  0x151b43,
  0x139baa,
  0x48e5ee,
  0xd4ffef,
  0xdfad5e,
  0xffecab,
  0x7a4c44,
);
function glint(x, y, c, n) {
  line(x - n, y, x + n, y, c, 0.72);
  line(x, y - n - 1, x, y + n + 1, c, 0.85);
  put(x, y, ice);
  glow(x, y, 12, 12, c, 0.48);
}

// Ruido repetible con ondulación horizontal y varias escalas de profundidad.
const field = Float32Array.from({ length: 65536 }, () => rand());
const at = (x, y) => field[(x & 255) + 256 * (y & 255)];
function noise(x, y) {
  const u = Math.floor(x),
    v = Math.floor(y);
  x -= u;
  y -= v;
  return (
    (at(u, v) * (1 - x) + at(u + 1, v) * x) * (1 - y) +
    (at(u, v + 1) * (1 - x) + at(u + 1, v + 1) * x) * y
  );
}

const tide = palette(
  0x060e24,
  0x091333,
  0x0d1943,
  0x102651,
  0x13365c,
  0x14496b,
  0x125e76,
  0x117988,
  0x15979d,
  0x2facad,
  0x58cbc6,
);
// Distancia al borde para la luz que recorre el pie de los muros.
const coast = new Uint16Array(W * H).fill(800);
for (let i = 0; i < coast.length; i++) {
  const x = i % W,
    y = Math.floor(i / W);
  if (floor(x >> 5, y >> 5)) coast[i] = 0;
  else
    coast[i] = Math.min(x ? coast[i - 1] + 1 : 800, y ? coast[i - W] + 1 : 800);
}
for (let i = coast.length - 1; i >= 0; i--)
  coast[i] = Math.min(
    coast[i],
    i % W < W - 1 ? coast[i + 1] + 1 : 800,
    i + W < coast.length ? coast[i + W] + 1 : 800,
  );

function lagoon() {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = coast[x + y * W];
      if (!d) continue;
      const drift = noise(x / 105, y / 95);
      const wave = noise(x / 22 + drift * 4, y / 6);
      const shine = noise(x / 8, y / 2);
      const t =
        1.8 * drift +
        1.5 * noise(x / 267, y / 175) +
        wave * 0.72 +
        shine * 0.5 +
        Math.max(0, 1 - d / 86) ** 2 * (5.7 + wave * 1.7) +
        (wave > 0.8 && shine > 0.6 ? 1.4 : 0);
      put(x, y, tide[Math.min(10, Math.floor(t))]);
    }
  for (let i = 0; i < 11000; i++) {
    const x = int(W),
      y = int(H),
      d = coast[y * W + x];
    if (!d) continue;
    const c = pick([aqua, night, night, sea, ice]);
    rect(x, y, 1 + int(10), 1, c, 0.1 + rand() * 0.15);
    if (rand() < 0.23) rect(x + 4, y + 2, 2 + int(11), 1, c, 0.18);
    if (rand() < 0.026) glint(x, y, pick([gold, aqua, ice]), 1 + int(3));
  }
}
function lotus(x, y) {
  for (let i = 0; i < 14; i++) {
    const u = x + int(62) - 31,
      v = y + int(42) - 21;
    if (coast[u + W * v] < 10) continue;
    const r = 3 + int(7);
    ellipse(u, v + 2, r, r * 0.55, night, 0.7);
    ellipse(
      u,
      v,
      r,
      r * 0.55,
      pick(palette(0x1c526a, 0x1f7781, 0x247974, 0x206169)),
    );
    rect(u - 2, v - Math.floor(r * 0.55), r, 1, aqua, 0.56);
    line(u, v, u + r, v + 2, deep, 0.74);
  }
  glow(x, y, 38, 26, color(0xb251cc), 0.48);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const u = x + s * i * 3,
        v = y + i * 2;
      ellipse(u, v, 3, 5 - i, color(0x923b95));
      ellipse(u, v - 1, 2, 4 - i, color(0xe474cb));
      line(u, v - 1, u + s, v - 5 + i, color(0xffc2de));
    }
  ellipse(x, y + 3, 3, 1, light);
}

function stoneWall(x, y) {
  for (let i = 0; i < 16; i++) {
    const u = x + i * 2,
      r = int(4);
    rect(u, y, 2, 23 + r, night, 0.32);
    rect(u, y + 18 + r, 2, 2, pick([sea, aqua]), 0.6);
    rect(u, y, 2, 18, pick([ink, deep, deep]));
  }
  for (let i = 0; i < 2; i++) {
    const u = x + i * 16;
    rect(u + 1, y + 1, 14, 13, color(0x293159));
    rect(u + 1, y + 1, 1, 12, color(0x425378));
    rect(u + 2, y + 1, 13, 5, ink, 0.55);
    rect(u + 3, y + 13, 10, 3, color(0x1c264b));
    rect(u, y + 15, 16, 1, night);
    for (let j = 0; j < 4; j++) rect(u + int(14), y + int(11), 2, 2, ink, 0.4);
    if (rand() < 0.26) {
      for (let j = 0; j < 7; j++) {
        const v = u + int(11),
          h = int(14) + 3;
        rect(v, y, 2, h, color(0x184857));
        rect(v + 1, y + 1, 1, h - 1, color(0x2f8678));
        if (rand() < 0.5) rect(v, y + h, 2, 2, color(0xa781df));
      }
    }
  }
  rect(x, y, 32, 2, night);
}

// Losas de basalto biseladas con grietas, líquenes e incrustaciones.
const tiles = palette(
  0x596593,
  0x53618c,
  0x626d9d,
  0x5a6b99,
  0x52628b,
  0x616995,
);
const inlay = palette(0x333861, 0x414879, 0x454978);
const edges = palette(0xb0beda, 0x353e68, 0x272951, 0x889abe);
function tile(x, y, kind) {
  const row = y / T,
    col = x / T;
  const bridge = kind === "+";
  const c = kind === "*" ? color(0x687793) : pick(bridge ? inlay : tiles);
  const highlight = mix(c, ice, 0.27),
    shade = mix(c, ink, 0.26);
  rect(x, y, T, T, ink);
  rect(x + 1, y + 1, 30, 30, shade);
  rect(x + 2, y + 2, 28, 27, c);
  for (let k = 0; k < 16; k++) {
    const u = x + 3 + int(24),
      v = y + 3 + int(24);
    rect(
      u,
      v,
      1 + int(4),
      1 + int(3),
      rand() < 0.55 ? highlight : shade,
      0.15 + rand() * 0.26,
    );
  }
  rect(x + 2, y + 1, 27, 1, highlight);
  rect(x + 1, y + 2, 1, 26, highlight, 0.7);
  rect(x + 30, y + 3, 1, 25, ink, 0.36);
  rect(x + 2, y + 30, 27, 1, ink, 0.54);
  if (rand() < 0.23) {
    let u = x + int(18) + 7;
    for (let v = y + 1, n = 5 + int(10); v < y + n; v++) {
      put(u, v, ink, 0.66);
      put(u - 1, v, highlight, 0.62);
      u += pick([-1, -1, 0, 1]);
    }
  }
  if (kind === "=") {
    for (let i = 0; i < 4; i++) {
      const v = y + i * 8;
      rect(x, v, 32, 7, c);
      rect(x, v, 32, 2, edges[0]);
      rect(x, v + 4, 32, 3, shade);
      rect(x, v + 5, 32, 1, edges[2]);
      rect(x + int(20), v + 1, 4, 1, ice, 0.47);
    }
  }
  if (bridge || kind === "*") {
    for (const i of [4, 27]) {
      rect(x + i, y + 4, 1, 24, gold, 0.47);
      rect(x + 4, y + i, 24, 1, gold, 0.47);
    }
    for (let i = 0; i < 4; i++) {
      const a = [1, 0, -1, 0, 1],
        cx = x + 16,
        cy = y + 16;
      line(
        cx + a[i] * 5,
        cy + a[i + 1] * 5,
        cx + a[i + 1] * 5,
        cy + a[(i + 2) % 4] * 5,
        gold,
        0.76,
      );
    }
    rect(x + 15, y + 15, 3, 3, aqua, 0.84);
  }
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    if (floor(col + dx, row + dy)) continue;
    for (let d = 0; d < 6; d++) {
      const u = x + (dx > 0 ? 31 - d : dx < 0 ? d : 0),
        v = y + (dy > 0 ? 31 - d : dy < 0 ? d : 0);
      rect(
        u,
        v,
        dx ? 1 : T,
        dy ? 1 : T,
        [night, edges[0], edges[3], bridge ? gold : edges[1], edges[2], ink][d],
      );
    }
    const u = x + 16 + dx * 12,
      v = y + 16 + dy * 12;
    rect(u - 2, v - 2, 5, 5, bronze);
    rect(u - 1, v - 1, 3, 3, gold);
    put(u - 1, v - 1, light);
    if (!bridge && rand() < 0.55) {
      for (let i = 0; i < 20; i++) {
        const k = int(28) - 14,
          l = int(10) - 5;
        rect(
          u + k * dy + l * dx,
          v + k * dx + l * dy,
          1 + int(4),
          1 + int(4),
          pick(palette(0x205761, 0x308677, 0x4f9790, 0x374975, 0x69bc9b)),
          0.85,
        );
      }
    }
  }
}

function seal(x, y, r) {
  const cx = Math.round((x + 0.5) * T),
    cy = Math.round((y + 0.5) * T),
    R = Math.round(r * T);
  for (let i = -R; i <= R; i++)
    for (let j = -R; j <= R; j++) {
      const d = Math.hypot(i, j) / R;
      if (d > 1) continue;
      const phase = Math.atan2(i, j);
      const spoke = Math.abs(Math.cos(phase * 4));
      const star = 0.32 + 0.45 * spoke ** 7;
      const moon = d < 0.29 && Math.hypot(i / R + 0.12, j / R - 0.065) > 0.24;
      const tileEdge = (cx + j) % T === 0 || (cy + i) % T === 0;
      let c =
        d > 0.95 || (d < 0.82 && d > 0.78) || Math.abs(d - star) < 0.022 || moon
          ? gold
          : d > 0.84 && d < 0.91 && Math.cos(phase * 32) > 0.66
            ? aqua
            : d < 0.32
              ? deep
              : d < star
                ? sea
                : d > 0.8
                  ? ink
                  : color(0x272950);
      if (c === gold && (moon || i < 0)) c = light;
      put(cx + j, cy + i, c, tileEdge ? 0.24 : 0.78);
    }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    glint(
      cx + Math.round(Math.cos(a) * R * 0.8),
      cy + Math.round(Math.sin(a) * R * 0.8),
      aqua,
      2,
    );
  }
}

function islet(x, y, r) {
  for (let i = 0; i < 56; i++) {
    const angle = i * 2.4,
      d = Math.sqrt(rand()) * r;
    const u = Math.round(x + d * Math.cos(angle)),
      v = Math.round(y + d * 0.37 * Math.sin(angle));
    const m = 5 + int(11);
    ellipse(u, v + 5, m + 1, m * 0.55, night);
    ellipse(u, v + 1, m, m * 0.55, color(0x353764));
    ellipse(u, v, m - 2, m * 0.38, pick(palette(0x20505c, 0x367576, 0x374875)));
    rect(u - 3, v - 3, 6, 1, aqua, 0.51);
  }
}
const props = "assets/mapas/moon-props.png";
// Recortes explícitos de los cuatro motivos del original. Los tamaños están en píxeles de mapa.
const boxes = {
  door: [15, 0, 600, 580],
  willow: [616, 0, 638, 610],
  obelisk: [129, 585, 350, 669],
  well: [560, 660, 694, 532],
};
const cache = new Map();
async function prop(kind, cx, bottom, width, flip = false) {
  const key = kind + width;
  if (!cache.has(key)) {
    const [left, top, w, h] = boxes[kind];
    const art = sharp(props)
      .extract({ left, top, width: w, height: h })
      .resize({ width, kernel: "lanczos3" });
    cache.set(
      key,
      await art.ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    );
  }
  const { data, info } = cache.get(key),
    height = info.height;
  const x = Math.round(cx - width / 2),
    y = bottom - height;
  ellipse(cx, bottom - 1, Math.floor(width * 0.42), 6, night, 0.6);
  for (let i = 0; i < height; i++)
    for (let j = 0; j < width; j++) {
      const k = (i * width + (flip ? width - 1 - j : j)) * 4;
      if (data[k + 3] < 45) continue;
      if (kind === "willow" && floor((x + j) >> 5, (y + i) >> 5))
        throw Error(
          `Sauce sobre el sendero en ${(x + j) >> 5},${(y + i) >> 5}`,
        );
      put(x + j, y + i, [data[k], data[k + 1], data[k + 2]], data[k + 3] / 255);
    }
}
function firefly(x, y) {
  const hue = pick([aqua, light, color(0xf4afff)]);
  rect(x, y, 2, 2, hue);
  glow(x, y, 10, 10, hue, 0.53);
}

// Faroles votivos a la deriva. Los reflejos se interrumpen en las ondas.
function lantern(x, y) {
  const amber = color(0xff803c);
  for (let i = 0; i < 18; i++)
    rect(x - 4 + int(6), y + 5 + i * 2, 3 + int(8), 1, amber, 0.58 - i / 36);
  ellipse(x, y + 3, 14, 3, sea, 0.6);
  ellipse(x, y + 2, 10, 2, ink);
  rect(x - 7, y - 13, 15, 15, bronze);
  rect(x - 6, y - 12, 13, 11, amber);
  rect(x - 4, y - 12, 8, 9, light);
  rect(x + 3, y - 12, 1, 10, bronze);
  rect(x - 8, y - 14, 17, 2, gold);
  rect(x - 6, y - 15, 13, 2, light);
  rect(x - 9, y, 19, 2, gold);
  glow(x, y - 6, 41, 44, amber, 0.67);
  glow(x, y - 8, 13, 14, light, 0.62);
}

function crystalReef(x, y, size) {
  const cx = Math.round(x * T),
    bottom = Math.round(y * T);
  islet(cx, bottom, size);
  for (const [s, lean] of [
    [1, 0],
    [0.63, -0.59],
    [0.48, 0.58],
    [0.32, -0.16],
  ]) {
    const h = Math.round(size * 1.72 * s);
    const base = cx + Math.round(size * lean * 0.62);
    for (let i = 0; i < h; i++) {
      const n = i / h,
        span = Math.min(1, (1 - n) * 3) * h * 0.18;
      const mid = base + i * lean * 0.6;
      const edge = mid + span * (-0.4 + 0.72 * n);
      line(mid - span - 1, bottom - i, mid + span + 1, bottom - i, night);
      line(
        mid - span,
        bottom - i,
        edge,
        bottom - i,
        mix(color(0x5341bd), aqua, n),
      );
      line(
        edge,
        bottom - i,
        mid + span,
        bottom - i,
        mix(deep, color(0x0bb9df), n),
      );
      put(mid - span, bottom - i, ice, 0.89);
      put(edge, bottom - i, ice, 0.58);
      if (n > 0.65) line(mid - span, bottom - i, edge, bottom - i, ice, 0.5);
    }
    glint(base + h * lean * 0.6, bottom - h, aqua, 3);
  }
  glow(cx, bottom - size, 98, 97, aqua, 0.24);
  for (let i = 0; i < 24; i++) firefly(cx + int(75) - 38, bottom - int(58));
}

lagoon();
for (let i = 0; i < 205; i++) {
  const x = int(W - 80) + 40,
    y = int(H - 60) + 30,
    d = coast[x + y * W];
  if (d > 26 && d < 123) lotus(x, y);
}
for (const [x, y, r] of [
  [3.1, 8.7, 46],
  [27.9, 17.7, 58],
  [2, 32.4, 36],
  [14.1, 39.7, 33],
  [26.9, 39, 34],
  [18.6, 50.2, 16],
  [24.4, 50.2, 16],
])
  crystalReef(x, y, r);
for (const [x, y] of [
  [5, 6],
  [5.9, 7],
  [6.6, 5],
  [14, 5.5],
  [28, 4.2],
  [29, 5.5],
  [39, 4],
  [39.8, 6],
  [2, 20],
  [3, 18],
  [17.4, 15],
  [18.5, 16],
  [24.5, 15.3],
  [30, 28.1],
  [31, 29.1],
  [11.5, 28],
  [12.5, 29],
  [2.1, 35],
  [3.3, 35.8],
  [25.6, 37.5],
  [38, 46],
  [39, 44.8],
  [40, 47.5],
  [3, 46],
  [4, 45],
])
  lantern(x * T, y * T);
for (let y = 0; y < grid.length; y++)
  for (let x = 0; x < grid[y].length; x++) {
    if (!floor(x, y)) continue;
    if (!floor(x, y + 1)) stoneWall(x * T, (y + 1) * T);
    tile(x * T, y * T, grid[y][x]);
  }
for (const args of medallions) seal(...args);

for (const [tx, ty, size] of trees) {
  const x = Math.round((tx + 0.5) * T),
    y = ty * T;
  islet(x, y, Math.round(size * T * 0.35));
  await prop("willow", x, y, Math.round(T * size), tx > 21);
  glow(x, y - 41, 94, 70, color(0x8426d6), 0.24);
  for (let i = 0; i < 60; i++) {
    const u = x + int(170) - 85,
      v = y + int(51) - 28;
    rect(
      u,
      v,
      2 + int(3),
      1 + int(2),
      pick(palette(0xa855b7, 0xcc80eb, 0xceb6ff)),
      0.75,
    );
    if (rand() < 0.13) firefly(u, v);
  }
}

for (let y = 0; y < grid.length; y++)
  for (let x = 0; x < grid[y].length; x++) {
    if (grid[y][x] !== "o") continue;
    const cx = x * T + 16,
      b = (y + 1) * T - 1;
    await prop("obelisk", cx, b, 39, x > 21);
    glow(cx, b - 59, 48, 54, aqua, 0.52);
    glint(cx - 3, b - 63, ice, 2);
  }
const fx = fountain.x * T + 16,
  fy = fountain.y * T;
await prop("well", fx, fy, 158);
glow(fx, fy - 57, 133, 78, color(0x6befee), 0.31);
const gx = exit.x * T + 16,
  gy = exit.y * T;
glow(gx, gy - 100, 261, 206, color(0x4b48eb), 0.65);
await prop("door", gx, gy, 222);
glow(gx, gy - 52, 88, 92, color(0x28c8ff), 0.42);
for (let i = 0; i < 42; i++) firefly(gx + int(126) - 63, gy - 15 - int(156));
for (let i = 0; i < 30; i++) firefly(fx + int(120) - 60, fy - 39 - int(50));
const dir = "assets/mapas/generated";
await mkdir(dir, { recursive: true });
await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
  .removeAlpha()
  .png()
  .toFile(dir + "/moon-sanctuary.png");
console.log("Santuario lunar preparado", W, H);
