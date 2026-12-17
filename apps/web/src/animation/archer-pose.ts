type Clip = {
  action: string;
  delays: number[];
  sheet: CanvasImageSource;
};

type Context = CanvasRenderingContext2D;
const ink = "#21182b";
const bronze = "#bd6633";
const gold = "#ffcc66";
const jade = "#48ddbc";

function pixel(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  w = 1,
  h = 1,
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Local coordinates point right. The whole bow turns for the two vertical views.
function bow(ctx: Context, pull: number, nocked: boolean) {
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 10; i++) {
      const x = -Math.round((i * i) / 20);
      const y = side * i;
      pixel(ctx, ink, x - 1, y - 1, 4, 3);
    }
    for (let i = 0; i <= 10; i++) {
      const x = -Math.round((i * i) / 20);
      const y = side * i;
      pixel(ctx, bronze, x, y, 2);
      pixel(ctx, i > 8 || i === 3 ? gold : "#ed9952", x + 1, y);
      pixel(ctx, "#f4dcab", -5 - Math.round(pull * (1 - i / 10)), y);
    }
  }
  pixel(ctx, ink, -3, -2, 5, 5);
  pixel(ctx, "#467437", -2, -1, 3, 3);
  pixel(ctx, "#9ccd57", -2, -1, 3);
  pixel(ctx, jade, 1, -1, 1, 3);
  if (nocked) {
    const tip = 10 - pull;
    pixel(ctx, ink, -6 - pull, -1, 17, 3);
    pixel(ctx, gold, -5 - pull, 0, 16);
    pixel(ctx, jade, -5 - pull, -1, 3, 3);
    pixel(ctx, "#fff6c3", tip, -1, 2, 3);
    pixel(ctx, "#fff6c3", tip + 2, 0);
  }
}

function accessories(ctx: Context, flutter = 0) {
  for (let i = 0; i < 6; i++) {
    pixel(ctx, ink, 24 - i, 23 - i + (i > 2 ? flutter : 0), 5, 3);
  }
  for (let i = 0; i < 6; i++) {
    pixel(
      ctx,
      i < 3 ? "#1b968a" : jade,
      25 - i,
      24 - i + (i > 2 ? flutter : 0),
      3,
    );
  }
  pixel(ctx, gold, 24, 24, 2, 2);
  pixel(ctx, gold, 18, 32, 1, 3);
  pixel(ctx, "#124951", 23, 35, 14, 3);
  pixel(ctx, jade, 24, 35, 8);
  pixel(ctx, gold, 32, 36, 2, 2);
}

function travelingPose(ctx: Context, clip: Clip, side: boolean, frame: number) {
  const walking = clip.action.startsWith("walk");
  const bob = (walking ? [0, 1, -1, 0, 1, -1] : [0, 1, 1, 0])[frame];
  const sway = (walking ? [-1, 0, 1, 1, 0, -1] : [0, 0, 1, 0])[frame];
  // Keep the original stride and breathing while cropping the small carried bow.
  const cut = (side ? 34 : 33) + bob;
  const left = side ? 12 : 23;
  const width = side ? 25 : 29;
  const source = frame * 256;
  ctx.drawImage(clip.sheet, source, 0, 256, cut * 4, 0, 0, 64, cut);
  ctx.drawImage(
    clip.sheet,
    source + left * 4,
    cut * 4,
    width * 4,
    (52 - cut) * 4,
    left,
    cut,
    width,
    52 - cut,
  );
  if (side) ctx.drawImage(clip.sheet, source + 148, 184, 16, 24, 37, 46, 4, 6);
  ctx.drawImage(clip.sheet, source, 208, 256, 48, 0, 52, 64, 12);
  ctx.translate(0, bob);
  accessories(ctx, sway);
  // The grip follows the hand across the two halves of a step.
  const hand = side ? 45 : 18;
  const y = 40 + sway;
  pixel(ctx, ink, side ? 36 : hand, y - 2, side ? 10 : 7, 5);
  pixel(ctx, "#467437", side ? 36 : hand, y - 1, side ? 9 : 6, 3);
  ctx.translate(hand, y);
  if (!side) ctx.scale(-1, 1);
  bow(ctx, 0, false);
}

export function drawArcherPose(ctx: Context, clip: Clip, ms: number): void {
  const up = clip.action.endsWith("Up");
  const down = clip.action.endsWith("Down");
  const side = !up && !down;
  let frame = 0;
  let elapsed = ms;
  while (frame < clip.delays.length - 1 && elapsed >= clip.delays[frame]) {
    elapsed -= clip.delays[frame++];
  }
  const unit = 84 / 36;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(0, 25);
  ctx.scale(unit, unit);
  ctx.translate(-32, -58);
  if (!clip.action.startsWith("basic")) {
    travelingPose(ctx, clip, side, frame);
    ctx.restore();
    return;
  }
  const lean = [0, 1, 1, 2, -2, -1, 0][frame];
  const bob = [0, 1, 1, 0, -1, 0, 0][frame];
  const pull = [0, 3, 6, 8, -1, 1, 0][frame];
  const dx = side ? lean : 0;
  const dy = side ? bob : down ? lean : -lean;

  // The recovery cel has no baked-in projectile. Its 64 px grid is stored at 4x.
  function layer(x: number, y: number, w: number, h: number, ox = 0, oy = 0) {
    ctx.drawImage(
      clip.sheet,
      6 * 256 + x * 4,
      y * 4,
      w * 4,
      h * 4,
      x + ox,
      y + oy,
      w,
      h,
    );
  }
  layer(12, 48, 40, 10);
  layer(side ? 15 : 25, 47, side ? 25 : 15, 1);
  layer(24, 43, 16, 4);
  if (side) layer(15, 34, 9, 13);
  layer(side ? 24 : 23, 35, side ? 13 : 18, 10, Math.sign(dx), Math.sign(dy));

  const drawBow = () => {
    ctx.save();
    if (side) {
      const x = 45 + lean;
      pixel(ctx, ink, 32, 36 + bob, x - 32, 5);
      pixel(ctx, "#824436", 33, 37 + bob, x - 33, 3);
      pixel(ctx, gold, x - 6, 37 + bob, 1, 3);
      ctx.translate(x, 38 + bob);
    } else {
      ctx.translate(32, (up ? 20 : 44) + dy);
      ctx.rotate(((up ? -1 : 1) * Math.PI) / 2);
    }
    bow(ctx, pull, frame < 4);
    ctx.restore();
  };
  if (!side) {
    for (const x of [20, 39]) {
      pixel(ctx, ink, x, 35 + dy, 6, 7);
      pixel(ctx, "#995439", x + 1, 36 + dy, 4, 3);
      pixel(ctx, "#79ad43", x + 1, 39 + dy, 4, 2);
    }
  }
  if (up) drawBow();

  ctx.save();
  ctx.translate(dx, dy);
  layer(12, 22, 40, 13);
  accessories(ctx);
  ctx.restore();
  if (!up) drawBow();
  ctx.restore();
}
