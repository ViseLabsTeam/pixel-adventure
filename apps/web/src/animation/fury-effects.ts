import { bladeTip } from "./fury-motion";
type Context = CanvasRenderingContext2D;
const { sin, cos, PI, round, max, min } = Math;
const tau = PI * 2;
const clamp = (x: number) => max(0, min(1, x));
const phase = (x: number) => x - Math.floor(x);

function spark(
  ctx: Context,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x) - size, round(y) - size, size * 2, size * 2);
}

function halo(ctx: Context, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function charge(ctx: Context, ms: number) {
  const power = clamp((ms - 1420) / 1050) * clamp((3700 - ms) / 420);
  if (!power) return;
  ctx.save();
  ctx.globalAlpha = power;
  ctx.save();
  ctx.translate(0, 22);
  ctx.scale(1, 0.33);
  halo(ctx, 0, 0, 62, "#268bff88");
  ctx.restore();
  for (let i = 0; i < 180; i++) {
    const a = (tau * i) / 180,
      r = 19 + power * 27 + sin(5 * a + ms * 0.009) * 2;
    const x = r * cos(a),
      y = 22 + r * 0.23 * sin(a);
    const crest =
      max(0, sin(11 * a - ms * 0.013)) ** 5 * power * (9 + 6 * sin(3 * a));
    ctx.globalAlpha = power * (sin(a) < 0 ? 0.45 : 1);
    spark(ctx, x, y, 2, "#2061ca");
    spark(ctx, x, y - 1, 1, "#8feaff");
    for (let j = 1; j < crest; j += 2)
      spark(
        ctx,
        x + j * cos(a) * 0.55,
        y - j,
        1,
        j > crest * 0.6 ? "#8feaff" : "#399fff",
      );
  }
  for (let i = 0; i < 32; i++) {
    const u = phase(i * 0.618 + ms / 970);
    const a = i * 4.71 + u * 2;
    ctx.globalAlpha = power * sin(PI * u);
    spark(
      ctx,
      cos(a) * (45 - 22 * u),
      22 - 115 * u + sin(a) * 8,
      i % 5 ? 1 : 2,
      i % 2 ? "#52afff" : "#cffaff",
    );
  }
  ctx.restore();
}

function lightning(ctx: Context, ms: number, scale: number) {
  const power = clamp((ms - 2800) / 300) * clamp((3820 - ms) / 205);
  if (!power) return;
  const tick = Math.floor(ms / 64);
  ctx.save();
  ctx.globalAlpha = power;
  const { x: edge, y: tip } = bladeTip(ms, scale);
  halo(ctx, edge, tip, 34, "#ffcf5877");
  // Los dos extremos se afinan. El rayo se recoge hacia la espada.
  for (let strand = 0; strand < 3; strand++) {
    const side = strand === 1 ? -1 : 1;
    const end = tip + (-155 - tip) * power;
    for (let j = 0; j <= 125; j++) {
      const u = j / 125;
      const y = end + (tip - end) * u;
      const x =
        3 +
        (edge - 3) * u +
        side *
          sin(u * PI) *
          (sin(10 * u + tick) * 5 + sin(31 * u + tick * 4) * 2 + strand * 3);
      if (strand === 0 && j > 9) spark(ctx, x, y, 2, "#ffad35");
      spark(ctx, x, y, 1, strand ? "#ffc252" : "#fff8d1");
    }
  }
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 120; j++) {
      const u = j / 120,
        a = ms * 0.014 + u * 9 + PI * i;
      const x =
        edge +
        (3 - edge) * u +
        sin(a) * (4 + 23 * sin(u * PI)) +
        2 * sin(32 * u + tick);
      ctx.globalAlpha = power * (0.65 + 0.34 * cos(a)) * sin(PI * u);
      spark(ctx, x, tip + (24 - tip) * u, 2, "#ffae33");
      spark(ctx, x, tip + (24 - tip) * u, 1, "#fff2ad");
    }
  }
  ctx.restore();
}

// Cada lengua se estrecha en su extremo y oscila con su propia fase.
// Las tres bandas de color siguen la misma curva, incluso al disiparse.
function flame(
  ctx: Context,
  x: number,
  y: number,
  h: number,
  w: number,
  lean: number,
  seed: number,
) {
  if (h < 2) return;
  for (let j = 0; j < h; j++) {
    const u = j / h;
    const drift =
      lean * u * u +
      sin(seed + u * 8) * w * u * 0.8 +
      sin(seed * 2 + u * 15) * w * u * 0.21;
    const width = w * (1 - u) ** 0.73 * (0.92 + 0.14 * sin(seed + u * 12));
    const row = round(y - j),
      center = round(x + drift);
    const band = (radius: number, color: string) => {
      if (radius <= 0) return;
      const half = Math.ceil(radius);
      ctx.fillStyle = color;
      ctx.fillRect(center - half, row, half * 2, 1);
    };
    band(width, "#dc641c");
    band(width - 1, "#ff902d");
    band(width * (0.82 - u * 0.92), "#ffcf81");
    band(width * (0.52 - u), "#fff8d9");
  }
}

function fracture(ctx: Context, elapsed: number, base: number) {
  if (elapsed < 0 || elapsed >= 1900) return;
  ctx.save();
  ctx.translate(base, 25);
  ctx.globalAlpha = clamp((1900 - elapsed) / 700);
  const length = clamp((elapsed + 35) / 180);
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9;
    const reach = length * (28 + 14 * sin(i * 4));
    for (let j = 0; j < reach; j++) {
      const bend = sin(j * 0.42 + i) * min(3, j / 4);
      const x = j * cos(a) - bend * sin(a),
        y = (j * sin(a) + bend * cos(a)) * 0.36;
      spark(ctx, x, y, 2, "#422622");
      spark(ctx, x, y, 1, j < reach * 0.56 ? "#ffc467" : "#ec6424");
    }
  }
  const t = elapsed / 530;
  if (t < 1) {
    for (let i = 0; i < 15; i++) {
      const x = (i % 2 ? 1 : -1) * (8 + 38 * t) * (0.6 + 0.45 * cos(i * 5));
      const y = -(16 + 30 * Math.abs(sin(i * 8))) * 4 * t * (1 - t) + 7 * t;
      const r = i % 3 ? 2 : 3;
      spark(ctx, x, y, r, "#452d29");
      spark(ctx, x + 1, y - 1, r - 1, "#a56639");
      spark(ctx, x + 1, y - r, 1, "#ffcb76");
    }
  }
  spark(ctx, 0, 0, 4, "#ff9a2a");
  spark(ctx, 0, 0, 2, "#fff7bd");
  ctx.restore();
}

// El frente sube en columna y se pliega sobre sí mismo. Cada capa tiene
// su propia longitud para que el núcleo no llegue hasta la punta del rizo.
function crest(ctx: Context, age: number, clock: number, power: number) {
  const curl = clamp((age - 170) / 480);
  const height = power * (72 + 4 * sin(clock));
  const bands = [
    "#e97922",
    "#ff922d",
    "#ffb961",
    "#ffdc99",
    "#fff7d4",
    "#fffff4",
  ];
  for (let band = 0; band < bands.length; band++) {
    const length = [1, 0.99, 0.96, 0.9, 0.68, 0.49][band];
    ctx.fillStyle = bands[band];
    for (let j = 0; j <= 64; j++) {
      const u = (j / 64) * length;
      const angle = u * 3.75;
      const wave = sin(u * 10 + clock) * 3 + sin(u * 17 - clock * 0.7) * 1.7;
      const x =
        power * (wave + curl * (sin(angle) * 33 - 16 + u * 6) - band * 0.45);
      const y =
        height * ((1 - curl) * -u + curl * (cos(angle) - 1) * 0.5) -
        power * (1 - u) * 9;
      const radius =
        power *
        (22 - band * 3.4) *
        (1 - (u / length) ** 2) ** 0.7 *
        (0.92 + 0.13 * sin(clock * 1.7 + u * 11));
      const r = max(1, round(radius));
      // Octágonos escalonados mantienen el borde nítido al doblar la llama.
      const cx = round(x),
        cy = round(y);
      const cut = round(r * 0.36);
      ctx.fillRect(cx - r, cy - r + cut, 2 * r, 2 * (r - cut));
      ctx.fillRect(cx - r + cut, cy - r, 2 * (r - cut), 2 * r);
      if (j % 11 === 0 && band < 3) {
        const side = j % 22 ? 1 : -1;
        flame(
          ctx,
          cx + side * r,
          cy,
          min(17, r * 1.5),
          r * 0.5,
          -side * 6,
          clock + j,
        );
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const seed = clock + i * 2;
    flame(
      ctx,
      power * (-24 + i * 13),
      2,
      power * (24 + 10 * sin(seed)),
      power * 7,
      -10 * power,
      seed,
    );
  }
}

function eruption(ctx: Context, age: number) {
  if (age < 0 || age >= 425) return;
  const t = age / 425;
  ctx.save();
  ctx.globalAlpha = 1 - t * t;
  for (let i = 0; i < 17; i++) {
    const a = (-PI * (i + 1)) / 18;
    const radius = (i % 2 ? 31 : 54) * Math.sqrt(t);
    for (let j = 0; j < 12; j++) {
      const d = radius * (1 - j * (1 - t) * 0.06);
      const x = d * cos(a),
        y = d * sin(a) + t * t * 12;
      spark(ctx, x, y, 1 + round(j * (1 - t) * 0.4), "#ff892c");
      if (j > 1)
        spark(
          ctx,
          x,
          y,
          max(1, round(j * (1 - t) * 0.29)),
          j > 6 ? "#fff7cf" : "#ffca75",
        );
    }
  }
  ctx.restore();
}

function surge(
  ctx: Context,
  ms: number,
  contact: number,
  dx: number,
  dy: number,
) {
  const start = 3700;
  if (ms < start || ms >= contact + 2050) return;
  const progress = clamp((ms - start) / (contact - start));
  const age = ms - contact;
  const direction = dx < 0 ? -1 : 1;
  const base = direction * 3;
  const x = base + (dx - base) * progress,
    y = 25 + (dy - 25) * progress;
  ctx.save();
  for (let i = 0; i <= 42; i++) {
    const u = i / 42;
    const life = progress - u + max(0, age) / 660;
    if (life < 0 || life >= 0.79) continue;
    ctx.globalAlpha = 1 - life / 0.79;
    const px = base + (dx - base) * u + sin(i * 1.6) * 2,
      py = 25 + (dy - 25) * u + cos(i * 2.2) * 2;
    spark(ctx, px, py, 3, "#e64a22");
    spark(ctx, px, py, 1, "#fff5b1");
    if (i % 5 === 0)
      flame(
        ctx,
        px,
        py,
        16 * (1 - life) * (0.7 + 0.3 * sin(i + ms * 0.011)),
        3,
        -4,
        i + ms * 0.009,
      );
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  const release = clamp((age + 105) / 210);
  const fade = clamp((1750 - age) / 980);
  const power = release * fade;
  ctx.globalAlpha = clamp((2050 - age) / 950);
  halo(ctx, 0, -6, 26 + power * 44, "#ff681166");
  const clock = ms * 0.009;
  const height = (23 + power * 32) * fade;
  ctx.scale(direction, 1);
  eruption(ctx, age);
  ctx.globalAlpha = fade;
  for (let i = -4; i <= 4; i++) {
    const seed = clock + i * 2.41;
    const size = height * (1 - Math.abs(i) * 0.15) * (0.86 + 0.13 * sin(seed));
    const bend =
      i * 2 + sin(seed) * 4 - 14 * (1 - release) + power * 8 * sin(age * 0.005);
    flame(
      ctx,
      i * (1 + power * 5),
      4 - Math.abs(i) * 0.7,
      size,
      3 + power * 5,
      bend,
      seed,
    );
  }
  const volume = max(power, age < 0 ? 0.43 * progress : 0);
  if (volume > 0) crest(ctx, age, clock, volume);
  // Las brasas siguen subiendo después de apagarse el frente de fuego.
  for (let i = 0; i < 44; i++) {
    const u = phase(i * 0.618 + ms / (770 + (i % 5) * 67));
    const r = 13 + u * 30;
    ctx.globalAlpha = release * clamp((2050 - age) / 950) * sin(PI * u);
    spark(
      ctx,
      r * sin(i * 2.4 + u * 0.85),
      -u * (40 + 46 * Math.abs(cos(i))) + 4,
      i % 7 ? 1 : 2,
      i % 2 ? "#ffae39" : "#fff7b3",
    );
  }
  if (age >= 0 && age < 265) {
    const u = age / 265;
    ctx.globalAlpha = 1 - u;
    for (let i = 0; i < 84; i++) {
      const a = (tau * i) / 84;
      spark(
        ctx,
        48 * Math.sqrt(u) * cos(a),
        14 * Math.sqrt(u) * sin(a),
        1,
        "#ffcf62",
      );
    }
    const d = Math.ceil(26 * (1 - u) ** 2);
    ctx.fillStyle = "#ffffec";
    ctx.fillRect(-d, -2, d * 2, 5);
    ctx.fillRect(-2, -d, 5, d * 2);
  }
  ctx.restore();
}

export function drawFuryEffects(
  ctx: Context,
  ms: number,
  duration: number,
  dx: number,
  dy: number,
  scale: number,
  hit = true,
) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  charge(ctx, ms);
  ctx.save();
  if (dx < 0) ctx.scale(-1, 1);
  lightning(ctx, ms, scale);
  ctx.restore();
  if (hit || ms < duration * 0.55) surge(ctx, ms, duration * 0.55, dx, dy);
  fracture(ctx, ms - 3700, dx < 0 ? -3 : 3);
  ctx.restore();
}
