type Context = CanvasRenderingContext2D;
const colors: Record<string, string> = {
  k: "#100f29",
  d: "#17304a",
  s: "#12605a",
  e: "#099767",
  m: "#44df93",
  l: "#bcffd0",
  b: "#833e32",
  o: "#d77a30",
  g: "#ffc94e",
  h: "#fff2a2",
  w: "#fffcee",
  r: "#a61459",
  p: "#ff4771",
  v: "#8935ba",
  a: "#ec93ff",
};

// Cada carácter equivale a un píxel del dibujo. El punto deja ver la capa inferior.
const hood = [
  "........kkkkkkkk.......",
  ".....kkkghhhhgggkk.....",
  "...kkghggoooooboghkk...",
  "..khgoossddddsssobghk..",
  ".khgssseeeeeeeesssoghk.",
  "kggsmmemeessseemmmesggk",
  "khsmessssseeeessssmesgk",
  "kgsemggmesssssemggmesok",
  "kogegbhgesdddseghbgesbk",
  "kbsghvakgsdddsgkavhgssk",
  "kdsogvvogsdddsgovvgosdk",
  ".ksseggoesdddseoggesdk.",
  ".koseeeeskgggkseeeesok.",
  "..kgossskoghhgkssdogk..",
  "...kgodkoggooogkdogk...",
  "....kokbghhhgggokok....",
  ".....kkogoooooobkk.....",
  "......kbhhhgggook......",
  ".......kogoooobk.......",
  "........kkkkkkk........",
];
const head = [
  "....kkk.......",
  "...kghgkkk....",
  "..kgawagmmkk..",
  ".kmgvvglleemk.",
  "kmesogemmmeskk",
  "kessmllmmesseeek",
  "ksedkkkessmmmdmk",
  "kdsegwkgedeeesk.",
  ".kdskogkskkkkkk.",
  "..ksskkkskk....",
];

function stamp(ctx: Context, rows: string[], x: number, y: number) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === ".") continue;
      ctx.fillStyle = colors[row[i]];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
}

function face(ctx: Context, gap: number, tongue: number, blink: boolean) {
  stamp(ctx, hood, -14, -11);
  stamp(ctx, head, -5, -8);
  if (blink) stamp(ctx, ["ssss", "kkkk", "ssss"], -1, -2);
  ctx.fillStyle = colors.k;
  ctx.fillRect(0, 0, 9, gap + 2);
  ctx.fillStyle = colors.r;
  ctx.fillRect(2, 1, 6, gap);
  stamp(ctx, ["kbogggghhk", ".kkkkkkkk."], 0, 1 + gap);
  if (gap) stamp(ctx, ["w..ww", "h..wh", "...h."], 5, 0);
  if (tongue) {
    ctx.fillStyle = colors.p;
    ctx.fillRect(9, 1, tongue, 1);
    ctx.fillRect(9 + tongue, 0, 2, 1);
    ctx.fillRect(9 + tongue, 2, 2, 1);
  }
}

function body(
  ctx: Context,
  phase: number,
  walking: boolean,
  hx: number,
  hy: number,
) {
  const points: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const x = walking ? -19 + 26 * t : -18 + 30 * t;
    const y = walking
      ? 6 + 3 * Math.sin(t * 8 - phase)
      : 6 - 3 * (1 - t) * Math.cos(t * 10 + Math.sin(phase));
    points.push({
      x: Math.round(x),
      y: Math.round(y),
      r: 1 + Math.round(2 * Math.min(1, t * 2)),
    });
  }
  const base = points[points.length - 1];
  for (let i = 1; i <= 34; i++) {
    const t = i / 34;
    points.push({
      x: Math.round(
        base.x * (1 - t) + hx * t - Math.sin(Math.PI * t) * (walking ? 3 : 9),
      ),
      y: Math.round(base.y * (1 - t) + hy * t + Math.sin(Math.PI * 2 * t) * 3),
      r: 3,
    });
  }
  for (const border of [true, false]) {
    points.forEach(({ x, y, r }, i) => {
      if (border) {
        ctx.fillStyle = colors.k;
        ctx.fillRect(x - r, y - r - 1, r * 2 + 1, r * 2 + 3);
        ctx.fillRect(x - r - 1, y - r, r * 2 + 3, r * 2 + 1);
      } else {
        ctx.fillStyle = colors.s;
        ctx.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
        ctx.fillStyle = colors.e;
        ctx.fillRect(x - r, y - r, r * 2 + 1, r);
        ctx.fillStyle = i % 14 < 3 ? colors.g : colors.m;
        ctx.fillRect(x, y - r, 1, 1);
      }
    });
  }
  for (let i = 12; i < points.length; i += 7) {
    const { x, y } = points[i];
    stamp(ctx, i % 14 === 5 ? ["mle", ".m."] : ["ogh", ".o."], x - 1, y - 2);
  }
}

function flash(ctx: Context, elapsed: number) {
  if (elapsed < 0 || elapsed >= 250) return;
  const t = elapsed / 250;
  ctx.globalAlpha *= 1 - t;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = 3 + 12 * t;
    ctx.fillStyle = i % 2 ? colors.g : colors.m;
    ctx.fillRect(
      Math.round(Math.cos(angle) * r) - 1,
      Math.round(Math.sin(angle) * r) - 1,
      2,
      2,
    );
  }
  ctx.fillStyle = colors.w;
  const arm = Math.round(7 * (1 - t));
  ctx.fillRect(-arm, -1, 2 * arm, 2);
  ctx.fillRect(-1, -arm, 2, 2 * arm);
}

function ease(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function drawChestSnake(
  ctx: Context,
  action: string,
  ms: number,
  dx: number,
  dy: number,
  effects: boolean,
  hit = true,
  effectsOnly = false,
) {
  const strike = action === "basic";
  const walking = action === "walk";
  const phase = (2 * Math.PI * ms) / (walking ? 1000 : strike ? 1100 : 1200);
  const windup = strike ? ease(ms / 430) * (1 - ease((ms - 430) / 170)) : 0;
  const reach = strike
    ? ease((ms - 440) / 210) * (1 - ease((ms - 670) / 370))
    : 0;
  const turn = dy && reach > 0.55 ? Math.sign(dy) : 0;
  const tx = Math.abs(dx) / 2,
    ty = dy / 2;
  const hx = Math.round(
    (1 + Math.sin(phase) * 2 - 6 * windup) * (1 - reach) +
      (tx - (dy ? 0 : 9)) * reach,
  );
  const hy = Math.round(
    (-13 + Math.sin(phase) * 1.5 + 5 * windup + (walking ? 4 : 0)) *
      (1 - reach) +
      (ty - (dy ? Math.sign(dy) * 9 : 1)) * reach,
  );
  const gap = strike
    ? Math.round(5 * ease((ms - 330) / 160) * (1 - ease((ms - 580) / 80)))
    : 0;
  const tongue =
    !strike && ms < 250 ? Math.round(5 * Math.sin((ms * Math.PI) / 250)) : 0;
  ctx.save();
  ctx.scale(dx < 0 ? -2 : 2, 2);
  if (!effectsOnly) {
    ctx.fillStyle = "#110b264d";
    ctx.fillRect(-15, 8, 29, 4);
    ctx.fillRect(-12, 7, 23, 6);
    body(ctx, phase, walking, hx, hy);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate((turn * Math.PI) / 2);
    face(ctx, gap, tongue, !strike && ms > 640 && ms < 720);
    ctx.restore();
  }
  if (strike && effects && hit) {
    ctx.translate(tx, ty);
    flash(ctx, ms - 650);
  }
  ctx.restore();
}
