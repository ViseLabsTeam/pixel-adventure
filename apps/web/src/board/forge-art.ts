import { movementStepMs } from "@umbral/content";
import { drawHost } from "./host-art";
import { designs as oldDesigns } from "../animation/enemy-designs";

type Kind =
  | "varkhul"
  | "ash-miner"
  | "ember-smith"
  | "lava-imp"
  | "iron-warden";
type Brush = CanvasRenderingContext2D;
const colors: Record<string, string> = {
  k: "#100d1a",
  d: "#201a30",
  s: "#392842",
  b: "#594564",
  m: "#997790",
  i: "#efd2be",
  r: "#6e1125",
  a: "#af2230",
  f: "#ff5325",
  o: "#ffac26",
  w: "#fffabc",
  g: "#df8736",
  c: "#8e4825",
  h: "#f9cd6c",
};
const plate = [
  "...kkkkkk....",
  ".kkiimmmikk..",
  "kimmbbbbgmmk.",
  "kimbsbbggbbk.",
  "kmbsdggbdsgk.",
  "kgccgcbfgcgk.",
  ".kksbskddbk..",
  "...kkk.kkk...",
];
const boot = [
  ".kggggk",
  ".kmsbsk",
  ".kgfgck",
  ".kbbmskk",
  "kmmmmbbk",
  "kkkgggkk",
];
const mail = [
  ".kkkkkkkkkkk.",
  "kbbmmiiiimmbk",
  "kssbbggwggbbk",
  "kmbddsgogssbk",
  ".kmbbsdfdbbk.",
  ".kdbbbsgbbsk.",
  "..ksdbgfbdk..",
  ".kgccghwhcgk.",
  ".kbbssgfgdbk.",
  "kkdggcgkgcckk",
  "kdbsdgdkdbssk",
  ".kkkkkk.kkkk.",
];
const head = [
  "..kkkkkkkk...",
  ".kimmiiimmkk.",
  "kimbbghhgbbmk",
  "kmbbbcoocssbk",
  "kbbssggggccbk",
  "kcgggghhggggk",
  "kskkffowoffkk",
  ".kdfkkowokkfk",
  ".kgfdkoookdgk",
  "..kgdkoookgk.",
  "...kskfoksk..",
  "....kkggkk...",
];
const face = [
  "...kkkkkk...",
  "..kiffooakk.",
  ".kffooofafrk",
  ".kffggggrrrk",
  "kffrkkrrkkfk",
  "krrkwwkkwwkk",
  ".krrffrrffk.",
  ".kkawkrrwak.",
  "...kfffark..",
  "....kkkkk...",
];
const lamp = [
  "..kkkkkk...",
  ".kgghohgk..",
  "kgghgwhhgk.",
  "kmgggohggkk",
  "kbbbbgggbbk",
  ".kkfokkfok.",
  ".kskdssdkb.",
  "..kmmssbk..",
  "...kkbkk...",
];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function ink(ctx: Brush) {
  const dot = (x: number, y: number, c: string, w = 1, h = 1) => {
    ctx.fillStyle = colors[c];
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function stamp(x: number, y: number, rows: string[]) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (row[i] !== ".") dot(x + i, y + j, row[i]);
    });
  }
  function part(x: number, y: number, side: number, draw: () => void) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(side, 1);
    draw();
    ctx.restore();
  }
  return { dot, stamp, part };
}
function weapon(ctx: Brush, kind: Kind, amount: number) {
  const { dot } = ink(ctx);
  ctx.save();
  ctx.rotate(Math.round(amount * 10) / 10);
  dot(-2, -15, "k", 4, 19);
  dot(-1, -14, "c", 2, 17);
  for (let i = -13; i <= 2; i += 3) dot(-1, i, "h", 2);
  if (kind === "varkhul") {
    dot(-3, -22, "k", 6, 18);
    dot(-2, -24, "k", 4, 3);
    dot(-2, -21, "g", 4, 16);
    dot(-1, -23, "w", 2, 19);
    for (let j = 0; j < 15; j++)
      dot(Math.round(Math.sin(j * 0.72)) - 1, j - 20, "f", 2);
    dot(-6, -7, "k", 12, 3);
    dot(-5, -7, "g", 10, 2);
    dot(-2, -8, "o", 4, 4);
    dot(-1, -7, "w", 2, 2);
  } else if (kind === "ash-miner") {
    for (let i = -8; i <= 8; i++) {
      const y = -15 + Math.floor((i * i) / 16);
      dot(i, y, "k", 1, 4);
      dot(i, y + 1, "m", 1, 2);
      dot(i, y + 1, "i");
    }
    dot(-2, -15, "g", 4, 3);
  } else {
    dot(-7, -17, "k", 14, 9);
    dot(-6, -16, "b", 12, 7);
    dot(-6, -16, "m", 12, 2);
    for (const x of [-6, 3]) {
      dot(x, -16, "c", 3, 7);
      dot(x, -15, "h", 2, 6);
      dot(x, -11, "g", 2, 2);
    }
    dot(-2, -14, "f", 4, 4);
    dot(-1, -13, "w", 2, 2);
  }
  ctx.restore();
}
function drawBody(
  ctx: Brush,
  kind: Kind,
  wave: number,
  step: number,
  wind: number,
  strike: number,
  phase: number,
) {
  const { dot, stamp, part } = ink(ctx);
  const king = kind === "varkhul",
    imp = kind === "lava-imp",
    miner = kind === "ash-miner",
    warden = kind === "iron-warden";
  const spread = king ? 11 : 8;
  const shoulder = king ? 11 : 9;
  const lift = imp ? wave * 2 - 3 : Math.abs(step) * -2;
  const swing = 1.29 * strike - 0.75 * wind;
  const lean = 3 * strike - 2 * wind;
  const h = -12 + lift + wave * 0.7 + wind * 2;
  ctx.globalAlpha = 0.5;
  dot(-spread, 8, "k", 2 * spread, 3);
  dot(-spread + 2, 7, "k", 2 * spread - 4, 5);
  ctx.globalAlpha = 1;
  if (imp) {
    for (const side of [-1, 1])
      part(4 * side, h, side, () => {
        for (let j = 0; j < 11; j++) {
          const y = Math.round(-j * 0.95 + wave * j * 0.5);
          dot(j, y, "k", 1, Math.ceil(10 - j * 0.65));
          dot(j, y + 1, "r", 1, Math.ceil(8 - j * 0.65));
          dot(j, y + 1, "f");
          if (j % 4 === 0) dot(j, y + 2, "a", 1, 7);
        }
      });
    for (let t = 0; t < 16; t++)
      dot(-t, 2 + Math.sin(t * 0.4 + wave) * 2, "a", 2, 2);
    dot(-15, 2 + wave * 2, "o", 3, 3);
  }
  for (const side of [-1, 1])
    part(0, 0, side, () => {
      if (king || (!miner && !imp && !warden)) {
        for (let y = 0; y < 20; y++) {
          const x = 6 + y * 0.46 + Math.sin(y * 0.4 + wave);
          dot(0, h + y, "r", Math.round(x) + 1, 2);
          dot(x - 2, h + y, "a", 2);
          dot(x, h + y, y > 15 ? "g" : "k");
        }
      }
      const foot = 4 + side * step * 3,
        ankle = 4 - Math.max(0, side * step) * 3 + (imp ? lift : 0);
      const hip = h + 10;
      for (let y = 0; y < ankle - hip; y++) {
        const t = y / (ankle - hip);
        const x = (lean * side + 3) * (1 - t) + foot * t;
        dot(x - 3, hip + y, "k", 7, 2);
        dot(x - 2, hip + y, imp ? "r" : "s", 5);
        dot(x + 1, hip + y, imp ? "f" : "b", 2);
      }
      part(foot, ankle, 1, () => {
        dot(-3, -2, "g", 6, 2);
        stamp(-4, 0, boot);
      });
    });
  part(lean, h, 1, () => {
    stamp(-6, 1, mail);
    for (const side of [-1, 1])
      part(0, 0, side, () => {
        const x = shoulder + (side === 1 ? 3 * strike : 0);
        const arm =
          6 + side * step * 2 + (side === 1 ? strike * 2 - wind * 4 : 0);
        dot(4, 2, "k", shoulder - 1, 6);
        dot(5, 3, imp ? "r" : "s", shoulder - 2, 4);
        for (let j = 0; j <= 6; j++) {
          const k = shoulder + ((x - shoulder) * j) / 6;
          const y = 3 + ((arm - 3) * j) / 6;
          dot(k - 3, y - 1, "k", 7, 4);
          dot(k - 2, y, imp ? "a" : "b", 5, 2);
          dot(k - 2, y, imp ? "f" : "m", 1, 2);
        }
        if (king) {
          for (let i = 0; i < 3; i++) {
            const j = shoulder + i * 2;
            dot(j, -6 + i, "k", 3, 8);
            dot(j + 1, -5 + i, "h", 1, 6);
          }
        }
        if (!imp && !miner) stamp(shoulder - 6, -2, plate);
        else {
          dot(6, 1, imp ? "r" : "b", 5, 6);
          dot(7, 1, imp ? "f" : "m", 4, 2);
        }
        part(x, arm, 1, () => {
          if (side === 1 && !imp) weapon(ctx, kind, 0.47 + swing);
          dot(-3, -1, "k", 6, 6);
          dot(-2, 0, "b", 4, 4);
          dot(-2, 0, "i", 4);
          dot(-2, 2, "g", 4);
          if (warden && side === -1) {
            for (let i = 0; i < 16; i++) {
              const w = 6 - Math.floor(Math.max(0, i - 10) * 0.8);
              dot(-w, i - 8, "k", 2 * w, 2);
              dot(1 - w, i - 8, "g", 2 * w - 2);
              dot(2 - w, i - 8, "b", Math.max(1, 2 * w - 4));
            }
            dot(-1, -8, "g", 2, 15);
            dot(-3, -4, "s", 6, 6);
            dot(-2, -3, "o", 4, 4);
            dot(-1, -2, "w", 2, 2);
          }
        });
      });
    if (king || imp)
      for (const side of [-1, 1])
        part(0, 0, side, () => {
          for (let j = 0; j < 9; j++) {
            const x = 4 + j * 0.75,
              y = -6 - j * j * 0.11;
            const width = 5 - Math.floor(j / 2);
            dot(x - 1, y - 1, "k", width + 1, width + 1);
            dot(x, y, "c", width, width);
            dot(x, y, "g", width, 1);
            dot(x, y, "h");
          }
        });
    if (miner) stamp(-4, -7, lamp);
    else if (imp) stamp(-5, -8, face);
    else stamp(-5, -10, head);
    if (king || imp) {
      for (let i = 0; i < 8; i++) {
        const x = ((i * 5) % 10) - 4;
        const y = -10 - ((i * 3 + wave * 1.2 + 7) % 6);
        dot(x, y, i % 2 ? "f" : "o", 1, 2);
      }
    }
    if (phase > 1) {
      dot(-2, -4, "o", 8, 1);
      dot(0, -4, "w", 5, 1);
    }
  });
}
function strikeTrail(
  ctx: Brush,
  kind: Kind,
  ms: number,
  dx: number,
  dy: number,
  hit: boolean,
) {
  const { dot } = ink(ctx);
  const p = clamp((ms - 365) / 700);
  if (p <= 0) return;
  const missile = kind === "lava-imp" || kind === "varkhul";
  const n = kind === "varkhul" ? 3 : 1;
  for (let trail = 0; trail < n; trail++) {
    for (let i = 0; i < 12; i++) {
      const u = clamp(p - i * 0.014);
      const arc = Math.sin(Math.PI * u);
      const x = (dx * u + arc * (trail - 1) * dy * 0.25) / 2,
        y =
          (dy * u - arc * (missile ? 35 : 6) - arc * (trail - 1) * dx * 0.25) /
          2;
      const r = 1 + Math.floor((12 - i) * 0.34);
      dot(x - r, y - r, "r", 2 * r + 1, 2 * r + 1);
      dot(x - r + 1, y - r + 1, "f", 2 * r - 1, 2 * r - 1);
      if (r > 1)
        dot(x - r + 2, y - r + 2, i < 5 ? "w" : "o", 2 * r - 3, 2 * r - 3);
      dot(x + Math.cos(i) * 6, y - i, "o", 1, 2);
    }
  }
  if (p > 0.82 && hit) {
    for (let i = 0; i < 14; i++) {
      const t = (i * Math.PI) / 7,
        r = (p - 0.82) * (i % 2 ? 185 : 120);
      dot(
        dx / 2 + Math.cos(t) * r,
        dy / 2 + Math.sin(t) * r,
        i % 2 ? "w" : "o",
        2,
        2,
      );
    }
  }
}
export function forgeActor(kind: Kind) {
  return (
    ctx: Brush,
    action: string,
    ms: number,
    dx: number,
    dy: number,
    effects: boolean,
    hit = true,
    effectsOnly = false,
    phase = 1,
  ) => {
    const walk = action === "walk",
      attack = action === "basic";
    const p =
      (ms * Math.PI * 2) / (walk ? movementStepMs : attack ? 1100 : 1200);
    const wave = Math.sin(p),
      step = walk ? Math.sin(p * 2) : 0;
    const wind = attack ? clamp(ms / 300) * (1 - clamp((ms - 300) / 160)) : 0;
    const strike = attack
      ? clamp((ms - 350) / 200) * (1 - clamp((ms - 750) / 320))
      : 0;
    if (!effectsOnly) {
      ctx.save();
      const scale =
        kind === "varkhul" ? 2.75 : kind === "lava-imp" ? 1.75 : 2.1;
      ctx.scale(dx < 0 ? -scale : scale, scale);
      drawBody(ctx, kind, wave, step, wind, strike, phase);
      ctx.restore();
    }
    if (effects && attack) {
      ctx.save();
      ctx.scale(2, 2);
      strikeTrail(ctx, kind, ms, dx, dy, hit);
      ctx.restore();
    }
  };
}
export const designs = {
  ...oldDesigns,
  host: { range: 3, draw: drawHost },
  "ash-miner": { range: 1, draw: forgeActor("ash-miner") },
  "iron-warden": { range: 1, draw: forgeActor("iron-warden") },
  "ember-smith": { range: 2, draw: forgeActor("ember-smith") },
  "lava-imp": { range: 3, draw: forgeActor("lava-imp") },
  varkhul: { range: 3, draw: forgeActor("varkhul") },
};
export type DesignId = keyof typeof designs;
export const hasDesign = (id: string): id is DesignId =>
  Object.hasOwn(designs, id);
