type Context = CanvasRenderingContext2D;
const palette: Record<string, string> = {
  k: "#181427",
  n: "#37213a",
  m: "#651632",
  r: "#ae1735",
  c: "#ed3643",
  p: "#ff8580",
  d: "#17333a",
  s: "#276244",
  g: "#4b9543",
  l: "#94c94c",
  h: "#d4ec77",
  b: "#7f3b27",
  o: "#ce6e22",
  y: "#ffbe36",
  a: "#fff183",
  w: "#fffada",
  f: "#d6b89b",
  v: "#987486",
  t: "#1b9194",
  j: "#61fff0",
};

function stamp(ctx: Context, rows: string[], x: number, y: number) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = palette[row[i]];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  });
}

const crown = [
  "........kkk.......",
  ".kk....kayak....kk",
  ".kak..kayyok...kyk",
  ".kyakkayyooyk.kayk",
  ".koyyayyojoyykayok",
  "..koyyyojwjoyyyobk",
  "..kbaayyotoyaaayk.",
  "..koyoyyyoyyyyook.",
  "..kbbbbbbbbbbbbbk.",
];

const face = [
  "......kkkkkkkkkkkkkk......",
  ".....ksgglllllllllllk.....",
  "kk..ksgggglllllllllhkk..kk",
  "klkkgsggggllggggllhhglkkgk",
  ".khllgskkggggglgggkkglllk.",
  ".klssggllkkgggggkkllgsgsk.",
  "..klbsggkyakkggkaykgssgk..",
  "...ksdggkcyykllkyckggdk...",
  "...kyksggkkglhhgkkglgk....",
  "...koksgglgsgggsglllgk....",
  "....ksdgwgskgsskgwggsk....",
  ".....kdgwfggggggfwgsk.....",
  ".....ksgfwwkkkkwwfgsk.....",
  "......ksggggllggggsk......",
  ".......kdssggggssdk.......",
  "........kkkkkkkkkk........",
];

const robe = [
  "....kkkkkkkkkkkkk....",
  "..kkwwwwfwwwwwwwwkk..",
  ".kwwwwffwffwffwwwwwk.",
  "kwwvfffwwwffwwfffvfwk",
  "kffwrccvffwffvccrwffk",
  "kvfrccrokfyfkorycrfvk",
  ".krrcrokywjwykorrcrk.",
  ".kmcrobbkytykbbormmk.",
  ".kmroknnboyobnnkormk.",
  ".krokbbbbbobbbbbkork.",
  "kmroknyyoaayooynkormk",
  "kmrokbbboyyyobbbkormk",
  "kmrookmmnrrrnmmkoormk",
  "kmoorkmnrcycrnmkroomk",
  "kbbokkkkkkkkkkkkkobbk",
  ".kkk.............kkk.",
];
const boot = [
  ".kkkkkk.",
  ".kbnnbk.",
  ".koyyyk.",
  ".knbbobk",
  "knnbboobk",
  "kkkkkkkkk",
];

const finial = [
  "...kkk...",
  "..kayyk..",
  ".kaywoyk.",
  "kayojaoyk",
  "kybjwjtok",
  "koyojtoyk",
  ".koyyyok.",
  "..kbbbk..",
  ".kayyook.",
  "..kkkkk..",
];
const fist = [".kkkkk.", "kllhlgk", "kgglggk", "ksgsgsk", ".kssdk.", "..kkk.."];

function cloak(ctx: Context, sway: number) {
  for (let i = 0; i < 16; i++) {
    const x = -7 - Math.round((7 + sway) * Math.pow(i / 15, 1.7));
    ctx.fillStyle = palette.k;
    ctx.fillRect(x - 1, i - 18, 10 - x, 1);
    if (i === 15) continue;
    ctx.fillStyle = palette.m;
    ctx.fillRect(x, i - 18, 8 - x, 1);
    ctx.fillStyle = palette[i === 14 ? "o" : "r"];
    ctx.fillRect(x, i - 18, 7, 1);
    ctx.fillStyle = palette[i === 14 ? "a" : "c"];
    ctx.fillRect(x + 1, i - 18, 2, 1);
    ctx.fillStyle = palette.n;
    ctx.fillRect(x + 4, i - 18, 2, 1);
  }
}

function scepter(ctx: Context, x: number, y: number) {
  ctx.fillStyle = palette.k;
  ctx.fillRect(x - 1, y + 4, 3, 17);
  ctx.fillStyle = palette.o;
  ctx.fillRect(x, y + 4, 1, 16);
  stamp(ctx, finial, x - 4, y - 4);
  stamp(ctx, [".kkk.", "koyyk", ".kbk."], x - 2, y + 18);
  stamp(ctx, fist, x - 3, y + 9);
}

function wave(
  ctx: Context,
  ms: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  hit: boolean,
) {
  const arc = (
    r: number,
    start: number,
    end: number,
    color: string,
    width: number,
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.stroke();
  };
  const tau = 2 * Math.PI;
  if (ms < 420) {
    ctx.translate(x, y);
    const charge = ms / 420;
    ctx.globalAlpha = charge;
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + charge * 2;
      const r = 32 - 24 * charge;
      ctx.fillStyle = i % 2 ? palette.a : palette.w;
      ctx.fillRect(
        Math.round(r * Math.cos(a)) - 2,
        Math.round(r * Math.sin(a)) - 2,
        4,
        4,
      );
    }
    arc(6 + charge * 8, 0, tau, palette.a, 2);
  } else if (ms < 850) {
    const t = (ms - 420) / 430;
    ctx.translate(x + (dx - x) * t, y + (dy - y) * t);
    ctx.rotate(Math.atan2(dy - y, dx - x));
    const r = 12 + t * 14;
    ctx.translate(-r, 0);
    ctx.shadowColor = "#ff9b12";
    ctx.shadowBlur = 9;
    arc(r, -1.25, 1.25, palette.o, 6);
    arc(r, -1.12, 1.12, palette.y, 5);
    arc(r, -0.82, 0.82, palette.w, 3);
    arc(r - 8, -1, 1, palette.a, 2);
  } else if (hit) {
    const t = Math.min(1, (ms - 850) / 250);
    ctx.translate(dx, dy);
    ctx.globalAlpha = 1 - t;
    arc(5 + t * 26, 0, tau, palette.y, 5);
    arc(5 + t * 26, 0, tau, palette.w, 2);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(tau / 8);
      ctx.fillStyle = i % 2 ? palette.w : palette.a;
      ctx.fillRect(-2, t * 23, 4, (i % 2 ? 21 : 13) * (1 - t));
    }
  }
}

export function drawGoblinKing(
  ctx: Context,
  action: string,
  ms: number,
  dx: number,
  dy: number,
  effects: boolean,
  hit = true,
  effectsOnly = false,
) {
  const walk = action === "walk",
    cast = action === "basic";
  const phase = (ms * 2 * Math.PI) / (walk ? 1000 : 1200);
  const step = walk ? Math.sin(phase) : 0;
  const bob = walk
    ? Math.round(2 * Math.abs(step))
    : Math.round(Math.sin(phase));
  const prepare = cast
    ? Math.min(1, ms / 320, Math.max(0, (420 - ms) / 100))
    : 0;
  const strike = cast
    ? Math.max(0, Math.min(1, (ms - 320) / 100, (980 - ms) / 380))
    : 0;
  const lean = Math.round(2 * strike - prepare);
  const x = 12 + Math.round(4 * strike - 2 * prepare + step);
  const y = -21 - bob + Math.round(3 * strike - 5 * prepare);
  const facing = dx < 0 ? -1 : 1;
  if (!effectsOnly) {
    ctx.save();
    ctx.translate(0, 25);
    ctx.scale(facing * 3, 3);
    ctx.fillStyle = "#100d2266";
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 2, 0, 0, 7);
    ctx.fill();
    cloak(ctx, Math.round(Math.cos(phase) * 1.5 + strike * 3));
    for (const side of [-1, 1]) {
      stamp(
        ctx,
        boot,
        side * 5 - 5 + Math.round(side * step * 3),
        -6 - Math.round(Math.max(0, side * step) * 3),
      );
    }
    stamp(ctx, robe, -12 + lean, -19 - bob);
    stamp(ctx, fist, -13 + lean - Math.round(step * 2), -12 - bob);
    stamp(ctx, face, -15 + lean, -29 - bob);
    stamp(ctx, crown, -11 + lean, -36 - bob);
    // El puño acompaña al cetro y la manga se extiende desde el hombro.
    for (let i = 0; i <= x - 7; i++) {
      const top = Math.round(-14 - bob + ((y + 22 + bob) * i) / (x - 7));
      ctx.fillStyle = palette.k;
      ctx.fillRect(7 + i, top, 1, 6);
      ctx.fillStyle = palette.r;
      ctx.fillRect(7 + i, top + 1, 1, 4);
      ctx.fillStyle = palette.c;
      ctx.fillRect(7 + i, top + 1, 1, 1);
    }
    scepter(ctx, x, y);
    ctx.restore();
  }
  if (cast && effects) {
    ctx.save();
    wave(ctx, ms, facing * (x + 0.5) * 3, 25 + (y + 0.5) * 3, dx, dy, hit);
    ctx.restore();
  }
}
