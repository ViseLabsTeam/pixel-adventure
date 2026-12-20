import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const root = "assets/nigromante";
const dir = root + "/generated";
const clips = {
  idle: [12, 1600],
  walk: [12, 2000],
  walkUp: [12, 2000],
  walkDown: [12, 2000],
  basic: [12, 1440],
  special: [16, 1920],
  ultimate: [24, 2640],
};
const { sin, cos, round, PI } = Math;
const clamp = (v) => Math.max(0, Math.min(v, 1));
const raw = { width: 256, height: 256, channels: 4 };
const ink = 0x170f22ff,
  lining = 0x312438ff,
  fold = 0x493254ff,
  velvet = 0x704783ff;
const mint = 0x72ffd6ff,
  pearl = 0xe8ffdbff;

// La referencia tiene cuatro figuras sobre negro opaco. Se muestrea la
// cuadrícula del original en vez de interpolar sus píxeles en cada pose.
async function palette() {
  const { data, info } = await sharp(root + "/source.png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== 1344 || info.height !== 756)
    throw Error("Se esperaba la hoja original del Nigromante");
  return (x, y) => {
    const i = 4 * (round(x) + round(y) * info.width);
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (Math.max(r, g, b) < 12) return 0;
    // Contraste de pliegues y reflejo violeta para las salas oscuras.
    if (b > r && r < 100)
      return (
        ((((r * 1.22) | 0) << 24) |
          (((g * 1.12) | 0) << 16) |
          (Math.min(255, (b * 1.32) | 0) << 8) |
          255) >>>
        0
      );
    return data.readUInt32BE(i);
  };
}
function canvas() {
  const frame = Buffer.alloc(256 * 256 * 4);
  function dot(x, y, c) {
    if (!c) return;
    const px = 128 + round(x),
      py = 66 + round(y);
    if (px <= 0 || px >= 255 || py <= 0 || py >= 255)
      throw Error("Nigromante fuera del lienzo");
    frame.writeUInt32BE(c, (py * 256 + px) * 4);
  }
  function stroke(x, y, u, v, r, c) {
    const d = Math.max(1, Math.ceil(Math.hypot(u - x, v - y)));
    for (let i = 0; i <= d; i++)
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++)
          if (a * a + b * b <= r * r + 1)
            dot(x + ((u - x) * i) / d + a, y + ((v - y) * i) / d + b, c);
  }
  return { frame, dot, stroke };
}

// Cada fila fija el peso del torso, la flexión de rodillas, la mano del
// báculo, el ángulo de la vara y la elevación de la mano libre.
const keys = {
  basic: [
    [0, 0, 0, 0, 0, 0, 0],
    [3, -4, 3, -4, -5, -0.12, 6],
    [5, 6, 2, 8, -7, 0.72, 14],
    [7, 5, 3, 6, -3, 0.55, 9],
    [11, 0, 0, 0, 0, 0, 0],
  ],
  special: [
    [0, 0, 0, 0, 0, 0, 0],
    [3, 2, 6, 1, 2, 0.17, 3],
    [7, -3, -2, -5, -22, -0.07, 21],
    [9, -1, -3, -3, -24, 0.06, 28],
    [11, 2, 1, 4, -12, 0.2, 19],
    [15, 0, 0, 0, 0, 0, 0],
  ],
  ultimate: [
    [0, 0, 0, 0, 0, 0, 0],
    [5, 4, 8, 3, 1, 0.32, 2],
    [9, -5, -3, -4, -27, -0.13, 30],
    [12, -7, -4, -4, -34, -0.12, 45],
    [14, 7, 8, 7, 1, 0.08, 32],
    [17, 5, 10, 6, 1, 0.05, 17],
    [20, 2, 4, 4, 0, 0.03, 7],
    [23, 0, 0, 0, 0, 0, 0],
  ],
};
function pose(action, i, count) {
  const cycle = (i / count) * PI * 2;
  const side = action !== "walkUp" && action !== "walkDown";
  const back = action === "walkUp";
  const moving = action.startsWith("walk");
  const step = moving ? cos(cycle) : 0;
  const lift = moving ? sin(cycle) : 0;
  let lean = 0,
    bob = moving ? round(2 * Math.cos(cycle * 2)) : round(1.6 * sin(cycle));
  let gripX = step * 6,
    gripY = moving ? -4 + 4 * step : bob - 1,
    angle = 0.04 * sin(cycle),
    raise = moving ? 2 * lift : 0;
  let energy = 0;
  const motion = keys[action];
  if (motion) {
    const k = Math.max(
      1,
      motion.findIndex((a) => a[0] >= i),
    );
    const a = motion[k - 1],
      b = motion[k],
      p = (i - a[0]) / (b[0] - a[0]);
    [lean, bob, gripX, gripY, angle, raise] = b
      .slice(1)
      .map((v, j) => a[j + 1] + (v - a[j + 1]) * p);
    energy = Math.sin((PI * i) / (count - 1)) ** 2;
  }
  return {
    side,
    back,
    step,
    lift,
    moving,
    cycle,
    lean,
    bob,
    gripX,
    gripY,
    angle,
    raise,
    energy,
    blink: action === "idle" && i === 8,
  };
}

function legs({ stroke, dot }, pose, sample) {
  const { side, back, step, lift, moving } = pose;
  for (const sign of [1, -1]) {
    const footX = sign * (side ? (moving ? 15 * step : 10) : 13),
      footY =
        124 +
        (side ? 0 : 4 * step * sign) -
        Math.max(0, lift * sign) * (side ? 9 : 5);
    const kneeX = sign * 10 + (side && moving ? step * sign * 6 + 5 : 0);
    stroke(sign * 8, 78, kneeX, 98, 6, ink);
    stroke(kneeX, 98, footX, footY - 5, 5, ink);
    stroke(kneeX, 99, footX, footY - 6, 4, 0x443847ff);
    const cx = side
      ? sign === 1
        ? 1192
        : 1097
      : back
        ? sign === 1
          ? 570
          : 468
        : sign === 1
          ? 232
          : 124;
    const base = side ? (sign === 1 ? 627 : 637) : 639;
    for (let dy = -10; dy <= 0; dy++)
      for (let dx = -8; dx <= 9; dx++) {
        if (dy < -5 && Math.abs(dx) > 6) continue;
        dot(footX + dx, footY + dy, sample(cx + dx * 4, base + dy * 4));
      }
  }
}
function robes({ dot }, pose, sample) {
  const { side, back, step, cycle, lean, bob, energy, blink } = pose;
  const center = side ? 1128 : back ? 520 : 178;
  // La capa se sujeta en los hombros. El viento llega al dobladillo
  // después del paso, mientras que la hebilla permanece en la cintura.
  for (let row = -9; row <= 120; row++) {
    const waist = clamp((74 - row) / 38);
    const wind = clamp((row - 52) / 57);
    const fall = round(bob * (1 - 0.68 * wind));
    const xShift = round(
      waist * lean +
        step * 1.5 +
        wind ** 2 * (sin(cycle - 0.7) * 2 - 7 * energy),
    );
    for (let x = -41; x <= 41; x++) {
      const flutter = round(
        wind ** 2 * (Math.sin(x * 0.24 + cycle) * 1.5 - 2 * energy),
      );
      const y = row - fall - flutter;
      const sx = center + 4 * x,
        sy = 136 + 4 * y;
      if (side && (sx < 999 || sx > 1219 || (sx > 1210 && sy < 294))) continue;
      if (!side && (back ? sx < 418 || sx > 657 : sx > 271)) continue;
      // Las botas, el puño y el cayado se articulan aparte.
      if (sy >= 578 && (side ? sx > 1050 : Math.abs(x) < 24)) continue;
      if (!side && !back && sx >= 265 && sy > 332) continue;
      let color = sample(sx, sy);
      if (!color) continue;
      if (
        side &&
        sy >= 349 &&
        sy <= 480 &&
        sx >= 1052 &&
        sx <= 1112 &&
        Math.abs(sx - (1073 + (sy - 350) * 0.14)) < 25
      ) {
        color =
          sx < 1064
            ? lining
            : sx < 1080
              ? 0x40294fff
              : sx < 1096
                ? 0x35213fff
                : 0x27182eff;
      }
      if (side && sx >= 1154 && sx <= 1172 && sy >= 211 && sy <= 221) {
        if (blink) color = sy < 218 ? ink : 0xb48d81ff;
        else if (sy === 216) color = sx === 1164 ? pearl : mint;
      }
      dot(x + xShift, row, color);
    }
  }
}

function sleeve({ dot, stroke }, pose, sample) {
  const { lean, bob, step, raise, energy } = pose;
  const sx = lean - 13 + step,
    sy = 51 + bob;
  const tx = -11 + lean - 11 * step + raise * 0.8,
    ty = 80 + bob - raise;
  const ex = sx - 2 + raise * 0.32 - step * 5,
    ey = sy + 15 - raise * 0.16;
  stroke(sx, sy, ex, ey, 8, ink);
  stroke(sx, sy, ex, ey, 7, lining);
  stroke(sx - 3, sy, ex - 4, ey, 2, fold);
  // La esclavina cubre el hombro. Los pliegues se unen a la parte
  // superior de la manga, independientemente de la rotación del codo.
  const trim = [4, 3, 3, 1, 0, 1, 2, 3, 4, 2, 1, 0, -1, -2, -2];
  for (let i = 0; i < trim.length; i++) {
    const x = sx - 7 + i,
      y = sy + trim[i];
    stroke(x, sy - 3, x, y, 0, fold);
    dot(x, y + 1, ink);
    dot(x, y, velvet);
    dot(x, y - 1, i < 6 ? 0x9964a3ff : velvet);
  }
  stroke(sx + 3, sy - 2, sx + 3, sy + 2, 1, ink);
  stroke(sx + 3, sy - 1, sx + 3, sy + 1, 1, 0xb98f60ff);
  dot(sx + 3, sy - 1, pearl);
  dot(sx + 3, sy, energy > 0.45 ? mint : 0x744987ff);
  stroke(ex, ey, tx, ty, 7, ink);
  stroke(ex, ey, tx, ty, 6, lining);
  stroke(ex - 3, ey, tx - 3, ty - 1, 2, fold);
  stroke(ex - 4, ey + 1, tx - 5, ty + 2, 1, velvet);
  // El borde de la manga acompaña al puño al abrirse el codo.
  const a = Math.atan2(ty - ey, tx - ex),
    dx = cos(a),
    dy = sin(a);
  const cuff = (r, c) =>
    stroke(
      tx + 5 * dy - r * dx,
      ty - 5 * dx - r * dy,
      tx - 5 * dy - r * dx,
      ty + 5 * dx - r * dy,
      1,
      c,
    );
  cuff(4, ink);
  cuff(3, velvet);
  cuff(2, energy > 0.6 ? 0xc59ceaff : fold);
  for (let y = -4; y <= 5; y++)
    for (let x = -5; x <= 5; x++)
      dot(tx + x, ty + y, sample(1089 + 4 * x, 457 + 4 * y));
  if (raise > 17) {
    for (let i = 0; i < 3; i++) {
      stroke(tx + i, ty - 2 + i * 2, tx + 5 + i, ty - 4 + i * 3, 1, ink);
      stroke(tx + i, ty - 2 + i * 2, tx + 5 + i, ty - 4 + i * 3, 0, 0xe5ccb1ff);
    }
  }
}

function staff({ dot, stroke }, pose, sample) {
  const { side, back, lean, bob, angle, gripX, gripY, step, cycle, energy } =
    pose;
  const sign = back ? -1 : 1;
  const x = sign * (side ? 36 : 33) + gripX * (side ? 1 : 0.22),
    y = 61 + gripY;
  const shoulder = sign * (side ? 15 : 19) + lean + step;
  const ex = (shoulder + x) / 2,
    ey = (52 + bob + y) / 2 + 11;
  stroke(shoulder, 52 + bob, ex, ey, 7, ink);
  stroke(shoulder, 52 + bob, ex, ey, 6, lining);
  stroke(ex, ey, x, y, 6, ink);
  stroke(ex, ey, x, y, 5, fold);
  stroke(ex - 2, ey - 2, x - 2, y - 2, 1, velvet);
  stroke(ex + 3, ey, x + 3, y, 0, lining);
  stroke(x - sign * 5, y - 4, x - sign * 4, y + 4, 1, 0x99709bff);
  // El puño es el eje de la rotación. Se reconstruye solo la vara
  // oculta por la mano. El remate de hueso se extrae de cada vista.
  const dx = sin(angle),
    dy = -cos(angle);
  stroke(x - 61 * dx, y - 61 * dy, x + 32 * dx, y + 32 * dy, 2, ink);
  stroke(x - 60 * dx, y - 60 * dy, x + 31 * dx, y + 31 * dy, 1, 0x604032ff);
  stroke(
    x - 60 * dx - 1,
    y - 60 * dy,
    x + 31 * dx - 1,
    y + 31 * dy,
    0,
    0x957056ff,
  );
  const hx = x + 37 * dx,
    hy = y + 37 * dy;
  // Abrazaderas de hueso a cada lado de la empuñadura.
  for (const h of [-8, -10, 8, 10]) {
    const cx = x + h * dx,
      cy = y + h * dy;
    stroke(cx - 2 * dy, cy + 2 * dx, cx + 2 * dy, cy - 2 * dx, 0, 0xa08362ff);
    dot(cx + dy, cy - dx, 0xe1c29eff);
  }
  const u = side ? 1281 : back ? 392 : 305;
  for (let j = -16; j <= 17; j++)
    for (let i = -16; i <= 16; i++) {
      const a = round(-dy * i + dx * j),
        b = round(-dx * i - dy * j);
      if (Math.abs(a) > 8 || b > 15) continue;
      dot(hx + i, hy + j, sample(u + 4 * a, 229 + 4 * b));
    }
  const gx = hx + 7 * dx,
    gy = hy + 7 * dy;
  stroke(gx, gy - 2, gx, gy + 1, 1, 0xad54eaff);
  stroke(gx - 1, gy - 2, gx + 1, gy, 0, energy > 0.5 ? pearl : mint);
  if (cos(cycle * 2) > 0.6 || energy > 0.6) dot(gx - 1, gy - 2, pearl);
  if (!back) {
    for (const eye of [-4, 2])
      dot(hx + eye, hy + 2, energy > 0.34 ? mint : ink);
  }
  for (let b = -5; b <= 5; b++)
    for (let a = -5; a <= 5; a++)
      dot(x + a * sign, y + b, sample(1277 + 4 * a, 380 + 4 * b));
  return { x: 128 + round(gx), y: 66 + round(gy) };
}

function render(pose, sample) {
  const g = canvas();
  legs(g, pose, sample);
  const focus = staff(g, pose, sample);
  robes(g, pose, sample);
  if (pose.side) sleeve(g, pose, sample);
  return { frame: g.frame, focus };
}

export async function prepareNecromancer() {
  await mkdir(dir, { recursive: true });
  const sample = await palette();
  const animations = {};
  for (const [action, [count, duration]] of Object.entries(clips)) {
    const indices = Array.from({ length: count }, (_, i) => i);
    const delays = indices.map(
      (i) =>
        round(((i + 1) * duration) / count) - round((i * duration) / count),
    );
    const portraits = [];
    const frames = [],
      points = [];
    for (const i of indices) {
      const { frame, focus } = render(pose(action, i, count), sample);
      points.push(focus);
      if (action === "idle") {
        portraits.push(
          await sharp(frame, { raw })
            .extract({ left: 83, top: 61, width: 94, height: 136 })
            .resize(222, 320, { kernel: "nearest", fit: "fill" })
            .raw()
            .toBuffer(),
        );
      }
      frames.push({
        input: frame,
        raw,
        left: (i % 16) * 256,
        top: Math.floor(i / 16) * 256,
      });
    }
    if (action === "idle") {
      await sharp(frames[0].input, { raw })
        .trim({ background: "#00000000", threshold: 1 })
        .resize({ height: 320, kernel: "nearest" })
        .png()
        .toFile(dir + "/portrait.png");
      await sharp(Buffer.concat(portraits), {
        raw: { width: 222, height: 320 * count, channels: 4, pageHeight: 320 },
      })
        .webp({ lossless: true, loop: 0, delay: delays })
        .toFile(dir + "/idle-portrait.webp");
    }
    await sharp({
      create: {
        width: 4096,
        height: 256 * Math.ceil(count / 16),
        channels: 4,
        background: "#00000000",
      },
    })
      .composite(frames)
      .png()
      .toFile(dir + "/" + action + ".png");
    animations[action] = {
      count,
      delays,
      duration,
      originX: 0.5,
      originY: 0.75,
      scale: 104 / 126,
      source: action + ".png",
      indices,
      focus: points,
    };
  }
  await writeFile(
    dir + "/animations.json",
    JSON.stringify(animations, null, 2) + "\n",
  );
}
