import {
  ease,
  inkFor,
  prize,
  type Ink,
  type Reward,
  type Traveler,
} from "./treasure-actor-art";
import { heroPose } from "./treasure-actor-hero";

const { round, sin, cos, PI } = Math;

// Draw one half, then mirror around the centre seam of the lock.
function sides(ink: Ink, draw: () => void) {
  ink.layer(0, 0, draw, -1);
  draw();
}

function jaws(
  ink: Ink,
  gap: number,
  eyes: boolean,
  stunned: boolean,
  tongue: number,
) {
  const { dot, stamp, layer, line } = ink;
  const lip = 51 - gap;
  if (gap) {
    dot(-15, lip, "k", 30, gap);
    dot(-14, lip, "r", 28, gap);
    dot(-12, lip, "k", 24, gap);
    sides(ink, () => {
      line(14, lip, 13, 51, "v");
      // Stagger the rows so the bottom fangs slide between the upper ones.
      for (let i = 0; i < 4; i++) {
        const x = i * 4;
        const depth = Math.min(gap, [4, 3, 6, 3][i]);
        dot(x, lip, "e", 3, depth);
        dot(x, lip, "w", 2, depth);
        dot(x + 1, lip + depth, "h");
        if (gap > 3) {
          dot(x + 2, 48, "y", 2, 3);
          dot(x + 3, 47, "w", 1, 4);
        }
      }
      if (gap > 7) {
        dot(11, lip + 5, "u", 1, Math.min(6, gap - 6));
        dot(10, lip + 4, "i");
      }
    });
  }

  // Walnut slats, riveted brass bands, and two embers under the brow.
  layer(0, lip, () => {
    sides(ink, () => {
      stamp(0, -10, [
        "kkkkkkkkkkkkkk",
        "hhhhhhhhhhhhhgk",
        "EEEEEEEEEhggDEgk",
        "DDDDDDDDDghoDDgk",
        "CCCCCCCCCogcCCok",
        "DDDDDDEEDghgDDgk",
        "CCCCCCCCCgogCCok",
        "ggggggggghgggggk",
        "hhhhhhhhhghghhgk",
        "rrrrrrrrrrrrrrrk",
      ]);
      dot(10, -7, "w");
      dot(10, -4, "w");
      if (eyes) {
        if (stunned)
          stamp(3, -8, ["k...k", ".k.k.", "..k..", ".k.k.", "k...k"]);
        else
          stamp(2, -8, [".....kk", "...kkvk", "kkkvfgk", "kvfhwwk", ".kkkkk"]);
      }
    });
    stamp(-2, -9, [".gg.", "ghhg", "goog", "gkkg", "gkkg", "ghhg", ".gg."]);
  });

  sides(ink, () => {
    stamp(0, 51, [
      "rrrrrrrrrrrrrrrk",
      "gggggggggggggggk",
      "EEEEEEEEhggoEEgk",
      "DDDDDDDDghgoDDgk",
      "CCCCCCCCgogoCCok",
      "DDEEEEDDhhggDDgk",
      "DDDDDDDDgggoDDgk",
      "hhhhhhhhhhhhhhgk",
      "gggggggggooggook",
      "kkkkkkkkkkkkkkkk",
    ]);
  });
  stamp(-3, 51, [
    "ghhhhg",
    "hgAAgh",
    "hBwwAh",
    "hgAAgh",
    ".gohg.",
    ".ghhg.",
    "..gg..",
  ]);
  if (tongue > 0) {
    // A curling tongue trails over the front of the box.
    for (const [color, width] of [
      ["k", 6],
      ["v", 4],
      ["f", 2],
    ] as const) {
      for (let j = 0; j <= 14; j++) {
        const f = j / 14;
        const x = round((sin(f * PI * 1.5) * 4 + 5 * f) * tongue);
        const y = round(48 + (f * 13 - 2 * sin(PI * f)) * tongue);
        dot(x - (width >> 1), y - (width >> 1), color, width, width);
      }
    }
    dot(-1, 47, "y", 2, 1);
  }
}

// A short dust kick at the snap. Flecks carry on past the larger puffs.
function dust(ink: Ink, t: number, gold: boolean) {
  if (t <= 0 || t >= 1) return;
  const { dot, layer } = ink;
  sides(ink, () => {
    for (let i = 0; i < 5; i++) {
      const x = 14 + t * (9 + i),
        y = 58 - (i % 3) * 2 - 12 * t + (i % 2 ? 12 : 5) * t * t;
      layer(
        x,
        y,
        () => {
          const size = round(4 - 3 * t);
          dot(-size, 0, gold ? "o" : "s", 2 * size, size);
          dot(-size + 1, -size + 1, gold ? "g" : "b", 2 * size - 1, size);
          dot(0, -size, gold ? "h" : "l", size);
          dot(-i, -3 * i, gold ? "w" : "i");
        },
        1,
        1 - t,
      );
    }
  });
}

function flare(ink: Ink, t: number, gold: boolean) {
  if (t <= 0 || t >= 1) return;
  sides(ink, () => {
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.35) * PI) / 6;
      const x = sin(a),
        y = -cos(a);
      const r = 12 + t * (i % 2 ? 16 : 12);
      ink.line(
        x * (r - 8),
        37 + y * (r - 8),
        x * r,
        37 + y * r,
        gold ? "g" : "f",
        2,
      );
      ink.line(x * (r - 6), 36 + y * (r - 6), x * r, 36 + y * r, "w");
      ink.star(x * (r + 1), 37 + y * (r + 1), gold ? "h" : "f", 2);
    }
  });
}

function rays(ink: Ink, y: number, t: number) {
  const { line, layer } = ink;
  const pulse = sin(t * PI);
  layer(
    0,
    y,
    () => {
      for (let i = 0; i < 14; i++) {
        const a = PI * (i / 14 + 0.05 * t);
        const length = 11 + round((i % 2 ? 16 : 10) * pulse);
        line(0, 0, cos(a) * length, sin(a) * length, "A", 2);
        line(0, 0, cos(a) * length, sin(a) * length, "B");
      }
    },
    1,
    0.74 * pulse,
  );
}

function blessing(
  ink: Ink,
  id: Traveler,
  weapon: Reward,
  y: number,
  t: number,
) {
  const { dot, layer, star } = ink;
  const pulse = sin(t * PI);
  layer(0, y, () => {
    layer(
      0,
      0,
      () => {
        for (let row = -9; row <= 9; row++) {
          const r = round(Math.sqrt(94 - row * row));
          dot(-r, row, "A", r * 2);
          if (r > 3) dot(-r + 3, row, "B", r * 2 - 6);
        }
      },
      1,
      0.35 + 0.35 * pulse,
    );
    prize(ink, id, weapon);
    star(11, -3, "h", 2);
    star(-10, 3, "w", 2);
  });
  sides(ink, () => {
    for (let i = 0; i < 9; i++) {
      const f = (t * 1.7 + i * 0.233) % 1;
      layer(
        12 + ((i * 7) % 14),
        52 - 45 * f,
        () => star(0, 0, i % 2 ? "B" : "A", i % 3 ? 1 : 2),
        1,
        pulse * sin(PI * f),
      );
    }
  });
}

// The first 1800 ms are identical for both outcomes, including the palette.
// A single timestamp drives all layers, so a still frame needs no prior calls.
export function drawMimic(
  ctx: CanvasRenderingContext2D,
  classId: Traveler,
  weapon: Reward | undefined,
  ms: number,
  moon: boolean,
) {
  ms = Math.max(0, Math.min(ms, 3600));
  const progress = (from: number, to: number) =>
    ease((ms - from) / (to - from));
  const win = ms >= 1800 ? weapon : undefined;
  const bite = ms >= 1800 && !weapon;
  const open = progress(800, 1140) - progress(1320, 1400);
  const shock = progress(1340, 1400) - progress(1440, 1710);
  const brace = progress(260, 760) - progress(790, 1090);
  const recoil = progress(1800, 1930) - progress(1930, 2500);
  const rise = win ? progress(1800, 2410) : 0;
  const dazed = bite ? progress(2060, 2630) : 0;
  const grin = bite ? progress(1800, 2090) : 0;
  const shake =
    sin(ms / 28) * (progress(240, 760) - progress(780, 990) + shock);
  const bend = brace + 0.54 * dazed;
  const shoulder =
    33 + round(5 * bend - 4 * open - 3 * shock - 6 * recoil + rise);
  const duck = round((bite ? 4 : 1) * recoil * sin(ms / 56));
  const ink = inkFor(ctx, moon, win);
  const { dot, layer, stamp, star } = ink;
  ctx.clearRect(0, 0, 128, 136);
  ctx.save();
  ctx.scale(2, 2);
  ctx.translate(32, 0);
  layer(
    0,
    0,
    () => {
      dot(-24, 57, "k", 48, 4);
      dot(-18, 61, "k", 36, 2);
      dot(-12, 63, "k", 24);
    },
    1,
    0.52,
  );
  const prizeY = round(46 - 35 * rise);
  const shine = progress(1800, 3360);
  if (win) rays(ink, prizeY, shine);
  layer(duck, 0, () => {
    const arms = heroPose(
      ink,
      classId,
      shoulder,
      bend,
      rise,
      shock > 0.2 || bite,
    );
    arms(
      round(15 - 6 * brace + 5 * open + 5 * shock - 9 * rise + 4 * recoil),
      round(
        42 +
          3 * brace -
          15 * open -
          12 * shock -
          24 * rise -
          12 * recoil -
          6 * dazed,
      ),
    );
  });
  if (ms > 550 && ms < 1190) {
    layer(15, 13 - 3 * open, () =>
      stamp(0, 0, [
        ".kkkk",
        ".khwk",
        ".khwk",
        ".kgwk",
        "..gk.",
        "..kk.",
        ".....",
        "..hh.",
        "..hh.",
      ]),
    );
  }
  const slack = win ? progress(1860, 2330) : 0;
  layer(2 * shake, 2 * shock - 5 * open - 6 * grin * (1 - grin), () => {
    jaws(
      ink,
      round(16 * open + 7 * grin + 4 * slack),
      ms >= 530,
      slack > 0.5,
      Math.max(open, grin, slack),
    );
  });

  layer(0, 0, () => flare(ink, progress(1370, 1650), false), 1, shock);
  dust(ink, progress(1390, 1820), false);
  if (ms >= 1800) {
    layer(0, 0, () => flare(ink, progress(1800, 2230), !!win), 1, recoil);
    dust(ink, progress(1870, 2420), !!win);
  }
  if (win) {
    blessing(ink, classId, win, prizeY, shine);
  } else if (bite) {
    // Three stars orbit the hero's head, then settle in a fixed dizzy pose.
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * PI) / 3 + progress(1910, 3500) * PI * 3;
      layer(
        13 * cos(angle),
        Math.max(7, shoulder - 26) + 3 * sin(angle),
        () => star(0, 0, "h", 3),
        1,
        progress(1930, 2200),
      );
    }
    sides(ink, () => {
      const drift = 5 * sin(PI * progress(1910, 2670));
      stamp(17 + round(drift), 34 - round(drift), [
        "..u.",
        "..u.",
        ".aau",
        "auui",
        "uaai",
        ".uu.",
      ]);
    });
  }
  ctx.restore();
}
