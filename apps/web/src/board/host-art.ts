import { movementStepMs } from "@umbral/content";

type Brush = CanvasRenderingContext2D;
const ink = "#100d1b",
  brass = "#c88b48",
  light = "#ffe4a0",
  red = "#bc2747",
  ruby = "#ff4260",
  plum = "#442451",
  silk = "#87669e";

function card(c: Brush, x: number, y: number, angle: number, back = false) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(angle);
  c.fillStyle = ink;
  c.fillRect(-5, -7, 10, 14);
  c.fillStyle = back ? brass : light;
  c.fillRect(-4, -6, 8, 12);
  c.fillStyle = back ? "#57182e" : red;
  if (back) c.fillRect(-3, -5, 6, 10);
  else {
    c.fillRect(-3, -5, 1, 2);
    c.fillRect(2, 3, 1, 2);
  }
  c.rotate(Math.PI / 4);
  if (back) c.fillStyle = light;
  c.fillRect(-1.5, -1.5, 3, 3);
  c.restore();
}

// Paño, costuras y naipes a la misma escala lógica que las salas anteriores.
export function cardTable(
  c: Brush,
  w: number,
  h: number,
  walls: { x: number; y: number }[],
  rand: (n: number) => number,
) {
  const rect = (x: number, y: number, a: number, b: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, a, b);
  };
  rect(-400, -400, w + 800, h + 800, "#160f20");
  for (let y = -192; y < h + 192; y += 12)
    for (let x = -192; x < w + 192; x += 68) {
      const u = x + (y % 24 ? 34 : 0);
      rect(u, y, 67, 11, ["#321c25", "#2c1c29", "#402125"][rand(3)]);
      for (let k = 0; k < 7; k++)
        rect(u + rand(40), y + rand(10), 3 + rand(24), 1, "#211422");
    }
  for (let i = 0; i < 70; i++) {
    const x = rand(w + 234) - 117,
      y = rand(h + 146) - 73;
    if (x > -21 && x < w + 21 && y > -21 && y < h + 21) continue;
    c.save();
    c.translate(x, y);
    c.scale(2, 2);
    card(c, 0, 0, rand(6), !!rand(2));
    c.restore();
  }
  for (const [index, color] of [
    ink,
    "#623137",
    "#9f5d38",
    "#552832",
    brass,
    "#4a2634",
    light,
    "#132327",
  ].entries()) {
    const inset = [19, 17, 15, 14, 11, 9, 6, 5][index];
    rect(-inset, -inset, w + 2 * inset, h + 2 * inset, color);
  }
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < w; x += 8) rect(x, i ? h + 7 : -9, 4, 1, light);
    for (let y = 0; y < h; y += 8) rect(i ? w + 7 : -9, y, 1, 4, light);
  }
  for (let x = 0; x < w; x += 32)
    for (let y = 0; y < h; y += 32) {
      const pale = (x + y) % 64 === 0;
      rect(x, y, 32, 32, "#11272a");
      rect(x + 1, y + 1, 31, 31, pale ? "#3a7563" : "#235143");
      rect(x + 1, y + 1, 30, 1, pale ? "#659277" : "#427864");
      for (let k = 0; k < 45; k++)
        rect(
          x + 1 + rand(30),
          y + 2 + rand(29),
          1,
          1,
          pale ? "#427c68" : "#2c584c",
        );
      for (let j = -3; j <= 3; j++)
        rect(
          x + 12 + Math.abs(j),
          y + 16 + j,
          8 - 2 * Math.abs(j),
          1,
          pale ? "#477f69" : "#295c49",
        );
      for (const u of [3, 28])
        for (const v of [3, 28]) rect(x + u, y + v, 1, 1, "#b39b64");
    }
  for (const point of walls) {
    const x = point.x * 32 + 16,
      y = point.y * 32 + 15;
    rect(x - 13, y + 6, 26, 7, "#0f2425");
    c.save();
    c.translate(x, y);
    c.scale(2, 2);
    for (let k = 2; k >= -3; k--) card(c, 0, k, -0.12, true);
    card(c, 1, -4, 0.18);
    c.restore();
  }
  for (const x of [-11, w + 11])
    for (const y of [-11, h + 11]) {
      for (let i = 0; i < 4; i++) {
        const r = 9 - i * 2;
        rect(x - r, y - r, 2 * r, 2 * r, [ink, brass, "#541c36", red][i]);
      }
      rect(x - 2, y - 3, 2, 2, light);
    }
}

export function drawHost(
  c: Brush,
  action: string,
  ms: number,
  dx: number,
  dy: number,
  effects: boolean,
  hit = true,
  effectsOnly = false,
  phase = 1,
) {
  const attack = action === "basic";
  const wave = Math.sin((ms * Math.PI) / 600);
  const stride =
    action === "walk" ? Math.sin((ms * Math.PI * 2) / movementStepMs) : 0;
  const wind = attack ? Math.sin(Math.min(ms / 410, 1) * Math.PI) : 0;
  const cast = attack
    ? Math.sin(Math.PI * Math.max(0, Math.min((ms - 270) / 620, 1)))
    : 0;
  const accent = phase === 2 ? ruby : "#ddb7ff";
  if (!effectsOnly) {
    c.save();
    c.scale(dx < 0 ? -2 : 2, 2);
    const box = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    };
    box(-12, 8, 24, 3, "#10091488");
    for (const s of [-1, 1]) {
      const step = s * stride;
      box(s * 4 + step * 3 - 2, -2, 5, 10, ink);
      box(s * 4 + step * 3 - 2, 7 - Math.max(0, step * 3), 7, 2, ink);
      box(s * 4 + step * 3 + 1, 7 - Math.max(0, step * 3), 3, 1, brass);
    }
    c.translate(
      Math.round(cast * 3 - wind * 2),
      Math.round(wave - Math.abs(stride)),
    );
    // Levita de terciopelo con forro de vino y cadena de oro.
    for (let j = 0; j < 22; j++) {
      const width = 7 + Math.abs(j - 6) * 0.36;
      box(-width, -16 + j, width * 2, 1, ink);
      box(-width + 1, -16 + j, width * 2 - 2, 1, j < 11 ? plum : "#661d38");
      if (j > 9) box(-width + 2, -16 + j, 2, 1, red);
      box(-width + 4, -16 + j, width * 2 - 8, 1, "#211831");
      if (j < 10)
        for (const s of [-1, 1]) box(s * (5 - j * 0.5), -16 + j, 1, 1, brass);
    }
    box(-3, -15, 7, 3, light);
    box(0, -13, 2, 6, red);
    for (let i = 0; i < 4; i++) box(0, -6 + i * 2, 1, 1, light);
    for (const s of [-1, 1]) {
      const angle = s === 1 ? cast : -wind;
      const x = s * (10 + 5 * angle),
        y = -7 - angle * 7;
      box(s * 9 - 3, -15, 6, 9, ink);
      box(s * 9 - 2, -14, 5, 7, plum);
      box(s * 9 - 2, -15, 5, 2, brass);
      box(x - 2, y - 3, 5, 5, ink);
      box(x - 2, y - 3, 4, 3, light);
      if (s === 1)
        for (let i = -1; i <= 1; i++)
          card(c, x + i * 3, y - 6 + Math.abs(i), i * 0.45, i !== 0);
      else {
        box(-13, -19, 1, 26, brass);
        box(-14, -22, 3, 4, red);
        box(-13, -22, 1, 2, light);
      }
    }
    box(-6, -26, 13, 11, ink);
    box(-4, -22, 10, 5, "#ae6545");
    box(1, -22, 3, 4, "#efa268");
    box(-5, -25, 12, 4, ink);
    box(-3, -23, 3, 1, ruby);
    box(3, -23, 3, 1, ruby);
    box(-2, -23, 1, 1, light);
    box(5, -23, 1, 1, light);
    box(-3, -18, 8, 2, ink);
    box(-1, -18, 5, 1, light);
    box(-1, -16, 4, 2, ink);
    box(-10, -28, 22, 3, ink);
    box(-7, -37, 15, 11, ink);
    box(-6, -36, 13, 8, plum);
    box(-5, -35, 2, 6, silk);
    box(-6, -31, 14, 3, "#8b2341");
    box(3, -31, 3, 3, brass);
    box(4, -30, 1, 1, light);
    box(-9, -28, 19, 1, brass);
    for (let i = 0; i < 8; i++)
      box(-8 - i * 0.4, -31 - i, 2, 2, i % 2 ? accent : silk);
    c.restore();
  }
  if (!effects || !attack || ms < 410) return;
  const p = Math.min(1, (ms - 410) / 350);
  for (const i of [-1, 1, 0]) {
    const bend = Math.sin(p * Math.PI) * i * 26;
    const x = (dx < 0 ? -30 : 30) * (1 - p) + dx * p + bend;
    const y = -36 * (1 - p) + dy * p - 27 * Math.sin(p * Math.PI) + bend * 0.6;
    if (p < 1) {
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.scale(1.6, 1.6);
      card(c, 0, 0, p * 10 + i, !!i);
      c.restore();
    }
  }
  if (hit && p === 1) {
    const burst = (ms - 760) / 340;
    c.save();
    c.globalAlpha = 1 - burst;
    for (let i = 0; i < 20; i++) {
      const a = (Math.PI * i) / 10,
        r = (i % 2 ? 50 : 32) * Math.sqrt(burst);
      c.fillStyle = [light, ruby, accent][i % 3];
      c.fillRect(
        Math.round(dx + r * Math.cos(a)),
        Math.round(dy + r * Math.sin(a)),
        4,
        6,
      );
    }
    c.restore();
  }
}
