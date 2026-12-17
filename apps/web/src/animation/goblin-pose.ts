// Coordenadas de píxel con el suelo en y=9.
const colors: Record<string, string> = {
  k: "#181629",
  d: "#233442",
  s: "#245342",
  g: "#368348",
  l: "#78b847",
  h: "#bada55",
  w: "#fff4ca",
  y: "#ffc44a",
  a: "#ef732e",
  r: "#b63438",
  m: "#672837",
  b: "#573333",
  c: "#9d5032",
  o: "#d58842",
  v: "#889db4",
  i: "#c8eced",
};
const head = [
  ".........kkkkkkkk........",
  ".......kkgllllllhkk......",
  "......ksgllhhhhlllhk.....",
  ".....ksggllllllllllhk....",
  ".kk..ksgggllllllllllk....",
  ".klkkssgggggllllglllhk...",
  "..kllgsggggggllgkklllhk..",
  "...klhllggggggllrakgllhk.",
  "....kggsgggggggkrywkkllhk",
  ".....ksksgggggggkaakglhk.",
  "......kykssgggggggggskk..",
  "......kokkssggggggkkkk...",
  ".......kkksssgggglkwk....",
  "..........kkkksssskwk....",
  "..............kkkkkk.....",
];
const vest = [
  "...kkkkkkkkkk...",
  "..krrraarrrrmkk.",
  ".kmrrrraarrrmmk.",
  "..kmmmmrrrmmmk..",
  "..kbcocccbcgsk..",
  ".kskbbocbbgsgk..",
  ".kgskbbcckglgk..",
  ".ksgskbcockgsk..",
  "..kkkkkkoykkkk..",
  "..kcccbkokcbck..",
  "..kbbbkkykbbbk..",
  ".kkmrrmmkrrmmkk.",
  ".kbbmmkkkkmmbbk.",
  "..kkkk....kkkk..",
];
const blade = [
  ".................kkk",
  "..............kkkiwk",
  "......k..kkkkkiiwwk.",
  ".....kykkiiiwwwwwk..",
  "kkkkkkokvvvvviikk...",
  "kybbbkykdddkkkk.....",
  "kkkkkkokkkk.........",
  ".....kyk............",
  "......k.............",
];
type Context = CanvasRenderingContext2D;
function stamp(ctx: Context, rows: string[], x: number, y: number) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = colors[row[i]];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    }
  });
}
const boot = [
  ".kkkk.",
  "kglgsk",
  "ksggsk",
  "kbbcbk",
  "kcoockk",
  "kbbccck",
  "kkkkkkk",
];
const fist = [".kkkk.", "kglhlk", "ksglgk", "kssgsk", ".kkkk."];
const pad = [
  "..kkkkk..",
  ".koyyook.",
  "kocccccok",
  "kcbboobck",
  "kbbcccbk.",
  ".kkkkkk..",
];

let pixels: HTMLCanvasElement | undefined;
export function drawGoblinPose(
  ctx: Context,
  action: string,
  ms: number,
  dx: number,
  dy: number,
) {
  if (!pixels) {
    pixels = document.createElement("canvas");
    pixels.width = pixels.height = 96;
  }
  const brush = pixels.getContext("2d");
  if (!brush) return;
  brush.setTransform(1, 0, 0, 1, 48, 48);
  brush.clearRect(-48, -48, 96, 96);
  drawPixels(brush, action, ms, dx, dy);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pixels, -120, -120, 240, 240);
}

function drawPixels(
  ctx: Context,
  action: string,
  ms: number,
  dx: number,
  dy: number,
) {
  const walk = action === "walk",
    attack = action === "basic";
  const frame = attack
    ? Math.min(10, Math.floor(ms / 40))
    : Math.floor(ms / (walk ? 2000 / 12 : 80)) % (walk ? 12 : 8);
  const step = walk ? (frame * Math.PI) / 6 : 0;
  const breath = attack
    ? [0, 1, 2, 3, 2, 0, -1, 0, 1, 1, 0][frame]
    : walk
      ? Math.round(Math.cos(step * 2))
      : [0, 0, 1, 1, 2, 2, 1, 0][frame];
  const lean = attack ? [0, -1, -2, -3, -2, 2, 5, 5, 3, 1, 0][frame] : 0;
  const x = lean * Math.abs(dx),
    y = breath + Math.round(lean * dy * 0.4);
  const swing = attack
    ? [0, -0.18, -0.45, -0.74, -0.62, -0.34, 0, 0.43, 0.57, 0.34, 0][frame]
    : 0;
  const front = attack && frame >= 4 && frame <= 8;
  ctx.save();
  if (dx < 0) ctx.scale(-1, 1);
  function rect(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = colors[color];
    ctx.fillRect(x, y, w, h);
  }
  function link(ax: number, ay: number, bx: number, by: number) {
    for (const [color, r] of [
      ["k", 3],
      ["s", 2],
      ["g", 1],
    ] as const) {
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        rect(
          color,
          Math.round(ax + (bx - ax) * u) - r,
          Math.round(ay + (by - ay) * u) - r,
          2 * r,
          2 * r,
        );
      }
    }
  }
  ctx.globalAlpha = 0.64;
  rect("k", -10, 8, 21, 2);
  rect("k", -8, 7, 17, 4);
  ctx.globalAlpha = 1;
  for (const side of [-1, 1]) {
    const stride = walk
      ? Math.round(side * 3 * Math.sin(step))
      : attack && side === 1 && lean > 0
        ? 2
        : 0;
    const lift = walk ? Math.round(3 * Math.max(0, side * Math.cos(step))) : 0;
    const foot = side * 4 + stride;
    link(x + side * 3, y, foot, 4 - lift);
    stamp(ctx, boot, foot - 3, 3 - lift);
  }
  const flutter = walk
    ? Math.round(2 * Math.sin(step))
    : Math.round(breath / 2);
  // El extremo del pañuelo sigue el paso con un leve retraso.
  for (let i = 0; i < 11; i++) {
    const v =
      y -
      10 +
      Math.round(i * 0.3) +
      Math.round(Math.sin(i * 0.45 + frame * 0.7)) +
      flutter;
    const width = i > 7 ? 11 - i : 4;
    rect("k", x - 6 - i, v, 2, width + 1);
    rect("m", x - 6 - i, v + 1, 2, width - 1);
    rect("r", x - 6 - i, v + 1, 2, 1);
  }
  const off = walk ? Math.round(3 * Math.sin(step)) : 0;
  link(x + 4, y - 8, x + 8 - off, y - 4);
  stamp(ctx, fist, x + 5 - off, y - 6);
  stamp(ctx, vest, x - 8, y - 10);
  stamp(ctx, head, x - 14, y - 24);
  if (!attack && !walk && frame === 4) rect("g", x + 2, y - 16, 3, 2);
  stamp(ctx, pad, x - 9, y - 9);
  const angle = front
    ? Math.atan2(dy, Math.abs(dx)) + swing
    : -0.48 + swing + off * 0.035;
  const handX = front
    ? x + (dy === -1 ? -7 : Math.round(9 * Math.abs(dx)))
    : x - 3 + off + Math.round(swing * 5);
  const handY = front ? y + Math.round(12 * dy) : y - 2 + Math.round(swing * 6);
  link(x - 5, y - 5, handX, handY);
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  stamp(ctx, blade, -4, -4);
  ctx.restore();
  stamp(ctx, fist, handX - 3, handY - 2);
  ctx.restore();
}
