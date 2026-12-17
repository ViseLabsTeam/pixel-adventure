type Brush = CanvasRenderingContext2D;

const stone: Record<string, string> = {
  k: "#101624",
  d: "#222a3b",
  s: "#39485d",
  m: "#647588",
  l: "#96a9b6",
  w: "#e0e7dc",
  b: "#633a30",
  c: "#b46a39",
  g: "#eba952",
  h: "#ffe19a",
  t: "#087480",
  a: "#25e8d6",
  x: "#e1fff1",
};

const helmet = [
  "......kkk",
  "...kkkghgkkk",
  "..klwlgagllmk",
  ".klmlmgtgmmmsk",
  ".klmmmgcgmsmsk",
  ".kggghghghggck",
  ".kmskkkkkkkkkk",
  ".kmstaxxaxxxak",
  ".ksmdkttgttkk",
  "..kslskcgcksk",
  "..kdmskcbckdk",
  "...kkdsbbdkk",
  ".....kkkkk",
];
const torso = [
  "...kkkkkkkkkkkkkk",
  "..klmlmmmmmllllmmk",
  ".kmlsmmsssmmllmmsk",
  "klmskksssssmmmmsdk",
  "kmmkccgkkkkkggccbk",
  "kssksscgghggcbmsdk",
  ".kdksmscbagbsmsdk",
  "...kdmmkbtkmmsdk",
  "...kssmmdkdmsdsk",
  "...kbccckgkcccbk",
  "..kdddbghahgbdddk",
  "..kmmsskbgbkssmmk",
  ".klmsmdkskskdsmmsk",
  ".kmsskksdmdskkssdk",
  ".kcccbkdsmsskbccbk",
  "..kkkkkkkkkkkkkkk",
];
const shoulder = [
  "...kkkkkkk",
  ".kkglwwllmkk",
  "kggmllmmmsmgk",
  "khmlmmmsmssck",
  "kgmsmssksdsck",
  "kccggccccccbk",
  ".kkdddbbbkkk",
];
const fist = [
  "..kdsmsdk",
  ".kcllmmck",
  ".kgmmmssk",
  ".kggcccbk",
  "klmmlmmsk",
  "kmssmsdsk",
  "ksdksdkdk",
  ".kkkkkkk",
];
const boot = [
  "..kssmsk",
  "..kmmmsk",
  ".klmlmmsk",
  ".kccggcck",
  "..kdmmsk",
  ".kssmllmk",
  "klmmmsmmsk",
  "kddddddddk",
];
const shield = [
  ".......kkk",
  "....kkkghgkkk",
  ".kkkghgclmcggkkk",
  "khggclllmmmsccggk",
  "kgmlmkssddsskmkgk",
  "kgmmdsttttttsmsck",
  "kclskttdkdttkssck",
  "kglskddtatddkssck",
  "khmskdtaaatdkmsck",
  "kcssktakxkatkssbk",
  "kcsdkdtaxatdkdsbk",
  "kgggckdtatdkcggck",
  "kclskddtatddkssbk",
  "kgmskdtatatdkssck",
  ".kcmktatdtatkmbk",
  ".kgsktddkddtksck",
  "..kcmlstdtssmbk",
  "..kgcmlsdsmscck",
  "...kgccmsmccck",
  "....kkcgggcbk",
  "......kcgck",
  ".......kbk",
  "........k",
];

function stamp(
  ctx: Brush,
  rows: string[],
  x: number,
  y: number,
  bright = false,
) {
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i < row.length; i++) {
      const key = row[i];
      if (key === ".") continue;
      ctx.fillStyle =
        stone[bright && key === "a" ? "x" : bright && key === "t" ? "a" : key];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}

function rune(ctx: Brush, ms: number, dx: number, dy: number) {
  const t = (ms - 650) / 400;
  if (t < 0 || t >= 1) return;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.globalAlpha = 1 - t * t;
  const r = Math.round(6 + 34 * (1 - (1 - t) ** 3));
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    for (let j = 0; j < r; j += 3) {
      ctx.fillStyle = j % 12 === 0 ? stone.x : stone.a;
      ctx.fillRect(j - 2, r - j - 2, 4, 4);
    }
    ctx.fillStyle = stone.g;
    ctx.fillRect(-2, r + 4, 4, 6);
    ctx.fillStyle = stone.x;
    ctx.fillRect(-2, -2, 4, Math.round(24 * (1 - t)));
  }
  ctx.scale(2, 2);
  stamp(
    ctx,
    ["...x", "..axa", ".axxxa", "ax.x.xa", "...x", "..axa", ".a.x.a"],
    -3,
    -3,
    true,
  );
  ctx.restore();
}

export function drawSentinel(
  ctx: Brush,
  action: string,
  ms: number,
  dx: number,
  dy: number,
  effects: boolean,
  hit = true,
  effectsOnly = false,
) {
  const walk = action.startsWith("walk");
  const bash = action.startsWith("basic");
  if (!effectsOnly) {
    const up = bash && dy < 0;
    const down = bash && dy > 0;
    const cycle = (ms * Math.PI * 2) / (walk ? 1000 : 1200);
    const step = walk ? Math.sin(cycle) : 0;
    const wind = bash
      ? Math.min(1, ms / 440, Math.max(0, (650 - ms) / 180))
      : 0;
    const thrust = bash
      ? Math.max(0, Math.min(1, (ms - 470) / 180, (1050 - ms) / 350))
      : 0;
    const bright = bash ? ms >= 400 && ms < 800 : Math.cos(cycle) > 0.65;
    const lean = Math.round((up || down ? 0 : 4 * thrust) - 2 * wind);
    const bob = Math.round(
      (walk ? Math.abs(step) : (1 - Math.cos(cycle)) / 2) +
        wind +
        (down ? 2 : up ? -2 : 0) * thrust,
    );
    ctx.save();
    ctx.translate(0, 25);
    ctx.scale(dx < 0 ? -3 : 3, 3);
    ctx.fillStyle = "#0b0e20a8";
    ctx.fillRect(-12, -1, 24, 2);
    ctx.fillRect(-9, -2, 18, 4);
    const guard = () => {
      const x = Math.round(3 - 3 * wind + (up || down ? -11 : 4) * thrust);
      const y = Math.round(-24 + bob + (up ? -5 : down ? 12 : -1) * thrust);
      stamp(ctx, shield, x, y, bright);
    };
    if (up && thrust > 0.4) guard();
    for (const side of [1, -1]) {
      const stride = side * step;
      stamp(
        ctx,
        boot,
        -5 + side * 6 + Math.round(4 * stride),
        -8 - (walk ? Math.round(3 * Math.max(0, side * Math.cos(cycle))) : 0),
      );
    }
    ctx.translate(lean, bob);
    stamp(ctx, torso, -10, -23, bright);
    stamp(ctx, helmet, -7, -33, bright);
    stamp(
      ctx,
      fist,
      -15 + Math.round(3 * step - 2 * thrust),
      -17 + Math.round(step),
    );
    stamp(ctx, shoulder, -16, -23);
    ctx.translate(-lean, -bob);
    if (!up || thrust <= 0.4) guard();
    ctx.restore();
  }
  if (bash && effects && hit) rune(ctx, ms, dx, dy);
}
