import {
  ease,
  inkFor,
  prize,
  type Ink,
  type Reward,
  type Traveler,
} from "./treasure-actor-art";
import { heroPose } from "./treasure-actor-hero";

function coffer(ink: Ink, open: number, glow: number, ms: number) {
  const { dot, layer, stamp, star } = ink;
  const pivot = 45 - Math.round(open * 5);
  stamp(-15, pivot, [
    "...kkkkkkkkkkkkkkkkkkkkkkkk",
    "..khghhhhhhhhhhhhhhhhhhhhggk",
    ".kgEghEEEEEEEEEEEEEEEEEEggDgk",
    "kgDDhgDDDDDDDDDDDDDDDDDDggCCgk",
    "kgCDggCCCCCCCCCCCCCCCCCCggCCgk",
    "kghhhhhhhhhhhhhhhhhhhhhhhhhggk",
    "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
  ]);
  if (open > 0) {
    const height = Math.round(6 * open);
    dot(-12, 50 - height, "k", 24, height + 1);
    dot(-11, 51 - height, "C", 22, height);
    if (height > 1) dot(-10, 51 - height, "k", 20, height - 1);
    layer(
      0,
      0,
      () => {
        dot(-10, 49, "A", 20, 2);
        dot(-8, 48, "B", 16, 2);
        dot(-4, 47, "w", 8, 2);
      },
      1,
      glow,
    );
  }
  stamp(-15, 51, [
    "khhhhhhhhhhhhhhhhhhhhhhhhhhhgk",
    "kgEEggEEEEEEEEEEEEEEEEEEggEEgk",
    "kgDDggDDDDDDDDDDDDDDDDDDggDDgk",
    "kgCCggCCCCCCCCCCCCCCCCCCggCCgk",
    "kgEDggEEEEEEEEEEEEEEEEEEggEDgk",
    "kgDDggDDDDDDDDDDDDDDDDDDggDDgk",
    "kgCCggCCCCCCCCCCCCCCCCCCggCCgk",
    "khgghhgggggggggggggggggghhgggk",
    "kcccooccccccccccccccccccooccck",
    "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
  ]);
  stamp(-4, 49 + Math.round(2 * open), [
    "..kkkk",
    ".khhhgk",
    "khgFFggk",
    "kgFwwFgk",
    "kggFFggk",
    ".kggggk",
    "..kkkk",
  ]);
  if (!open && ms % 3600 < 500) star(-10 + (ms % 3600) / 30, 46, "w");
}

export function drawTreasureActor(
  ctx: CanvasRenderingContext2D,
  id: Traveler,
  item: Reward | undefined,
  ms: number,
  moon: boolean,
  opened = false,
) {
  ctx.clearRect(0, 0, 128, 136);
  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(32, 0);
  const ink = inkFor(ctx, moon, item);
  const { layer, dot, line, star } = ink;
  const progress = (start: number, duration: number) =>
    ease((ms - start) / duration);
  const bend = item ? progress(0, 480) - progress(1100, 580) : 0;
  const up = item ? progress(1100, 650) : 0;
  const open = item ? progress(420, 480) : Number(opened);
  const glow = item ? open - progress(1450, 700) : 0;
  const surge = item ? progress(1560, 190) - progress(1900, 940) : 0;
  const shoulder = item
    ? 33 + Math.round(6 * bend + up)
    : 33 + Math.round(Math.sin(ms / 400) * 0.85);
  const triumph = up === 1;
  const prizeY = Math.round(46 - 36 * up);
  layer(
    0,
    0,
    () => {
      dot(-25, 57, "k", 50, 4);
      dot(-20, 61, "k", 40, 1);
      dot(-14, 62, "k", 28);
    },
    1,
    0.46,
  );
  if (item && surge > 0) {
    layer(
      0,
      prizeY,
      () => {
        for (let i = 0; i < 10; i++) {
          const angle = ((i + 0.5) * Math.PI) / 10;
          const x = Math.cos(angle),
            y = Math.sin(angle);
          const length = 16 + surge * (i % 2 ? 12 : 9);
          line(0, 0, x * length, y * length, "A", 2);
          line(0, 0, x * length, y * length, "B");
        }
      },
      1,
      0.59 * surge,
    );
  }
  const arms = heroPose(
    ink,
    id,
    shoulder,
    bend,
    up,
    item ? ms > 950 && ms < 1150 : ms % 3000 > 2860,
  );
  coffer(ink, open, glow, ms);
  if (item && glow) {
    layer(
      0,
      0,
      () => {
        for (let i = -3; i <= 3; i++)
          line(i * 3, 48, i * 4, 46 - (i % 2 ? 10 : 5) * glow, "B", 2);
      },
      1,
      glow * 0.6,
    );
  }
  const arc = Math.sin(Math.PI * up);
  const handX = item ? 15 - 5 * bend - 9 * up + arc : 16;
  const handY = item
    ? 43 + 2 * bend - 4 * open + 6 * progress(900, 200) - 27 * up + 4 * arc
    : 43;
  arms(Math.round(handX), Math.round(handY));
  if (item && ms >= 1100) {
    layer(
      0,
      prizeY,
      () => {
        layer(
          0,
          0,
          () => {
            for (let y = -9; y <= 9; y++) {
              const half = Math.round(Math.sqrt(100 - y * y) * 1.15);
              dot(-half, y, "A", half * 2);
              if (Math.abs(y) < 8) dot(-half + 3, y, "B", half * 2 - 6);
            }
          },
          1,
          0.24 + 0.24 * surge,
        );
        prize(ink, id, item);
      },
      1,
      progress(1100, 130),
    );
    if (triumph) {
      star(10, 7, "B", 2);
      star(-10, 13, "w", 2);
      if (surge > 0)
        layer(
          0,
          10,
          () => star(0, 0, "w", 9),
          1,
          0.85 * (1 - progress(1750, 180)),
        );
    }
  }
  if (glow || surge)
    for (const side of [-1, 1])
      layer(
        0,
        0,
        () => {
          for (let i = 0; i < 12; i++) {
            const t = (ms / 920 + i * 0.327 + side * 0.17) % 1;
            const x = 11 + ((i * 7) % 16) + 2 * t;
            const y = 51 - 22 * up - 25 * t;
            layer(
              x,
              y,
              () => star(0, 0, i % 2 ? "A" : "B", i % 3 ? 1 : 2),
              1,
              Math.sin(Math.PI * t) * Math.max(glow, surge),
            );
          }
        },
        side,
      );
  ctx.restore();
}
