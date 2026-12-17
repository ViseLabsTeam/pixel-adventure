// El interior de la capucha permanece oscuro. Las luces se dibujan por encima.
const palette: Record<string, string> = {
  k: "#130f2d",
  s: "#272052",
  v: "#453484",
  p: "#7745c4",
  l: "#b080ff",
  h: "#edc9ff",
  m: "#116685",
  c: "#12c2d2",
  a: "#7afbf2",
  w: "#edfffa",
  o: "#b96939",
  g: "#ffc965",
};
const hood = [
  "......kkk.................",
  "......klpkk...............",
  ".....kvphllkkk............",
  ".....kvplhhhhllkk.........",
  "....ksvpplllllhhllkk......",
  "...ksvvpplpppplllhhllk....",
  "..ksvvpplppvvpppppllhhk...",
  "..ksvpplpvvssvvvppppllhk..",
  ".ksvppppvsskgoksvvvpppllk.",
  ".ksvpplvskkgagokkssvvppplk",
  "ksvvplvskkmkgokmmmksvvpppk",
  "ksvplvskmmkkokkksmmkkssvpk",
  "ksvplvskmkkkkkkkkkkmmksvvk",
  "ksvplskmkkkkkkkkkkkkkkksvk",
  "ksvplskmkkkkkkkkkkkkkkksvk",
  "ksvvlskmkkccckkkkkkcccksk.",
  ".ksvpskmkkkawckkkkkkawkks.",
  ".ksvplskmkkkackkkkkkkaksk.",
  "..ksvplskmkkkckkkkkkkckk..",
  "..kkvvplskmmkkkkkkkkmmk...",
  ".kvvkkvplvskmmmmmmmmkk....",
  "kppvvvkkvplllpppppllk.....",
  "kkllpvvvkkvpgooklvvppk....",
  "..kklppvvskoawgksvplkk....",
  "....kkllpvskagksplkk......",
  "......kkppvkokvlkk........",
  "........kkkkkkk...........",
];
type Brush = CanvasRenderingContext2D;
function glint(ctx: Brush, x: number, y: number, r: number) {
  ctx.fillStyle = palette.c;
  ctx.fillRect(x - r, y - 1, r * 2, 2);
  ctx.fillRect(x - 1, y - r, 2, r * 2);
  ctx.fillStyle = palette.w;
  ctx.fillRect(x - 2, y - 2, 4, 4);
}
function orb(
  ctx: Brush,
  ms: number,
  dx: number,
  dy: number,
  sx: number,
  sy: number,
  hit: boolean,
) {
  if (ms < 120 || ms >= 1090) return;
  const charge = Math.min(1, (ms - 120) / 280);
  const t = Math.max(0, Math.min(1, (ms - 400) / 400));
  if (!hit && t === 1) return;
  function point(u: number) {
    return [
      Math.round(sx + (dx - sx) * u),
      Math.round(sy + (dy - sy) * u - 13 * Math.sin(u * Math.PI)),
    ];
  }
  const [x, y] = point(t);
  ctx.save();
  if (t === 1) {
    const age = (ms - 800) / 290;
    ctx.globalAlpha = 1 - age;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const radius = 6 + age * (i % 2 ? 26 : 41);
      glint(
        ctx,
        x + Math.round(Math.cos(a) * radius),
        y + Math.round(Math.sin(a) * radius),
        i % 2 ? 3 : 6,
      );
    }
    glint(ctx, x, y, Math.round(21 * (1 - age)));
  } else {
    for (let i = 12; i > 0 && t > 0; i--) {
      const [px, py] = point(Math.max(0, t - i * 0.023));
      ctx.globalAlpha = 1 - i / 13;
      ctx.fillStyle = i % 2 ? palette.l : palette.c;
      ctx.fillRect(
        px - 3,
        py + Math.round(Math.sin(i * 0.7 + ms / 55) * 5) - 3,
        6,
        6,
      );
    }
    ctx.globalAlpha = charge;
    const r = Math.round(charge * 11);
    for (let j = r; j > 0; j--) {
      ctx.fillStyle = j > r - 2 ? palette.v : j > r - 4 ? palette.c : palette.a;
      const w = Math.round(j * 0.7);
      ctx.fillRect(x - w, y - j, w * 2, j * 2);
      ctx.fillRect(x - j, y - w, 2 * j, 2 * w);
    }
    glint(ctx, x, y, r + 4);
  }
  ctx.restore();
}
export function drawEcho(
  ctx: Brush,
  action: string,
  ms: number,
  dx: number,
  dy: number,
  effects: boolean,
  hit = true,
  effectsOnly = false,
) {
  const cast = action === "basic",
    walk = action === "walk";
  const phase = (Math.PI * 2 * ms) / (walk ? 1000 : 1200);
  const push = cast ? Math.sin(Math.min(1, ms / 800) * Math.PI * 2) : 0;
  const x = Math.round((walk ? 3 : 0) - 4 * push);
  const y = Math.round(-56 + 4 * Math.sin(phase));
  ctx.save();
  if (dx < 0) ctx.scale(-1, 1);
  const sx = dx === 0 ? 0 : 34,
    sy = dy < 0 ? -41 : dy > 0 ? 10 : -13;
  if (!effectsOnly) {
    ctx.fillStyle = "#11142b85";
    ctx.fillRect(-18, 20, 36, 4);
    ctx.fillRect(-14, 18, 28, 8);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(2, 2);
    for (let strand = 0; strand < 3; strand++) {
      for (let i = 0; i < 12; i++) {
        const sx =
          (strand - 1) * 6 +
          Math.round(
            (Math.sin(phase - i / 3 + strand) * i) / 3 -
              i * (walk ? 1.2 : 0.45),
          );
        const sy = 21 + i + (strand === 1 ? 3 : 0);
        const w = 5 - Math.floor(i / 3);
        ctx.fillStyle = palette.k;
        ctx.fillRect(sx - w, sy - 1, w * 2 + 1, 3);
        ctx.fillStyle = i < 6 ? palette.p : palette.c;
        ctx.fillRect(sx - w + 1, sy, w * 2 - 1, 2);
        ctx.fillStyle = i < 6 ? palette.l : palette.a;
        ctx.fillRect(sx + w - 2, sy, 1, 1);
      }
    }
    hood.forEach((row, j) =>
      [...row].forEach((key, i) => {
        if (key === ".") return;
        ctx.fillStyle = palette[key];
        ctx.fillRect(i - 12, j, 1, 1);
      }),
    );
    ctx.restore();
    for (const side of [-1, 1]) {
      const reach =
        cast && side === 1 ? Math.sin(Math.min(1, ms / 800) * Math.PI) : 0;
      const hx = Math.round(side * 29 * (1 - reach) + sx * reach);
      const hy = Math.round(
        (-12 + 5 * Math.cos(phase + side)) * (1 - reach) + sy * reach,
      );
      ctx.fillStyle = palette.v;
      ctx.fillRect(hx - 7, hy - 5, 14, 12);
      ctx.fillStyle = palette.g;
      ctx.fillRect(hx - 5, hy + 4, 10, 2);
      glint(ctx, hx, hy - 1, 6);
    }
    for (let i = 0; i < 3; i++) {
      const angle = phase + (2 * Math.PI * i) / 3;
      glint(
        ctx,
        Math.round(Math.sin(angle) * 33),
        Math.round(-52 + 9 * Math.cos(angle)),
        3,
      );
    }
  }
  if (cast && effects) orb(ctx, ms, Math.abs(dx), dy, sx, sy, hit);
  ctx.restore();
}
