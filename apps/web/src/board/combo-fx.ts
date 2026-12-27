import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";

type Event = GameView["events"][number];
type Point = { x: number; y: number };

function shards(
  scene: Phaser.Scene,
  point: Point,
  depth: number,
  dark: number,
  light: number,
) {
  const center = tileCenter(point);
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * i) / 8;
    const radius = i % 2 ? 52 : 86;
    const shard = scene.add
      .graphics({ ...center })
      .setDepth(depth)
      .setRotation(angle);
    shard.fillStyle(dark).fillRect(-5, -13, 10, 18).fillRect(-2, -20, 4, 28);
    shard.fillStyle(light).fillRect(-4, -12, 5, 14).fillRect(-2, -17, 3, 5);
    shard.fillStyle(0xf0ffff).fillRect(-3, -9, 3, 8);
    scene.tweens.add({
      targets: shard,
      x: center.x + Math.sin(angle) * radius,
      y: center.y - Math.cos(angle) * radius,
      duration: 455,
      ease: "Cubic.easeOut",
      alpha: 0,
      onComplete: () => shard.destroy(),
    });
  }
}

function arrow(scene: Phaser.Scene, from: Point, path: Point[], depth: number) {
  let previous = tileCenter(from);
  for (const [i, step] of path.entries()) {
    const start = previous;
    const next = tileCenter(step);
    previous = next;
    const bolt = scene.add
      .graphics({ ...start })
      .setDepth(depth)
      .setAlpha(0)
      .setRotation(Math.atan2(next.y - start.y, next.x - start.x));
    bolt.fillStyle(0x75d65d).fillRect(-32, -3, 32, 6).fillRect(-11, -8, 5, 16);
    bolt.fillStyle(0xedffbc).fillRect(-36, -1, 44, 2).fillRect(-6, -5, 6, 10);
    bolt.fillStyle(0xdef494).fillRect(-26, -7, 6, 14).fillRect(-30, -10, 4, 20);
    scene.tweens.add({
      targets: bolt,
      ...next,
      delay: i * 100,
      duration: 100,
      onStart: () => bolt.setAlpha(1),
      onComplete: () => bolt.destroy(),
    });
  }
}

function ward(scene: Phaser.Scene, point: Point, depth: number) {
  const center = tileCenter(point);
  const shield = scene.add.graphics({ ...center }).setDepth(depth);
  shield
    .fillStyle(0xffcd62)
    .fillRect(-15, -8, 30, 20)
    .fillRect(-10, 12, 20, 5)
    .fillRect(-5, 17, 10, 5);
  shield
    .fillStyle(0x803e37)
    .fillRect(-12, -5, 24, 14)
    .fillRect(-7, 9, 14, 5)
    .fillRect(-3, 14, 6, 4);
  shield.fillStyle(0xffffb9).fillRect(-2, -3, 4, 14).fillRect(-6, 1, 12, 4);
  for (const x of [-21, 19])
    shield.fillRect(x, -16, 3, 11).fillRect(x - 4, -12, 11, 3);
  scene.tweens.add({
    targets: shield,
    y: center.y - 52,
    duration: 700,
    alpha: 0,
    ease: "Sine.easeOut",
    onComplete: () => shield.destroy(),
  });
}

// Una corchea dentro de la llama y una espada de luz. Los mismos píxeles
// se dibujan más pequeños en cada casilla alcanzada por la descarga.
const embers = [
  ".....r.....",
  "....rrr....",
  "....ror..r.",
  ".r.rroorr..",
  ".rrroooor.r",
  ".rooyyyorr.",
  "rroyyykkor.",
  "rooyykkkorr",
  "royyykyyyor",
  "roykkkyyyor",
  ".oykkkyyor.",
  "..ooyyyoo..",
  "....ooo....",
];
const judgment = [
  "....ggg....",
  ".....w.....",
  ".....g.....",
  "g....g....g",
  "gggggwggggg",
  "..ggbbbgg..",
  "....cwb....",
  "....cwb....",
  "....cwb....",
  "....cwb....",
  "....cwb....",
  "....cwb....",
  ".....w.....",
];
const palette: Record<string, number> = {
  r: 0xbb2938,
  o: 0xff7624,
  y: 0xffef84,
  k: 0x531c38,
  w: 0xfffff6,
  g: 0xffc75d,
  c: 0x91efff,
  b: 0x6683ff,
};

function sigil(
  scene: Phaser.Scene,
  center: Point,
  depth: number,
  fire: boolean,
  delay: number,
) {
  const size = delay ? 3 : 4;
  const icon = scene.add
    .graphics({ x: center.x, y: center.y - (fire ? 0 : 45) })
    .setDepth(depth + 1)
    .setAlpha(0);
  const rows = fire ? embers : judgment;
  for (const [y, row] of rows.entries()) {
    for (const [x, key] of [...row].entries()) {
      if (key !== ".")
        icon
          .fillStyle(palette[key])
          .fillRect((x - 5) * size, (y - 7) * size, size, size);
    }
  }
  scene.tweens.add({
    targets: icon,
    y: center.y - (fire ? 25 : 0),
    delay,
    alpha: { from: 1, to: 0, ease: "Cubic.easeIn" },
    duration: 545,
    ease: "Cubic.easeOut",
    onStart: () => icon.setAlpha(1),
    onComplete: () => icon.destroy(),
  });
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * i) / 4;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const spark = scene.add
      .graphics({ x: center.x + dx * 14, y: center.y + dy * 14 })
      .setDepth(depth)
      .setAlpha(0);
    if (fire)
      spark
        .fillStyle(0xff6021)
        .fillRect(-3, -5, 6, 8)
        .fillStyle(0xffec76)
        .fillRect(-2, -9, 4, 8);
    else
      spark
        .fillStyle(0xaeebff)
        .fillRect(-2, -8, 4, 16)
        .fillStyle(0xffffea)
        .fillRect(-6, -2, 12, 4);
    scene.tweens.add({
      targets: spark,
      x: center.x + dx * 40,
      y: center.y + dy * 36 - (fire ? 24 : 0),
      delay: delay + 95,
      duration: 385,
      ease: "Sine.easeOut",
      alpha: { from: 1, to: 0 },
      onStart: () => spark.setAlpha(1),
      onComplete: () => spark.destroy(),
    });
  }
}

function arc(scene: Phaser.Scene, from: Point, to: Point, depth: number) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const span = Math.max(Math.abs(dx), Math.abs(dy));
  if (!span) return;
  const bolt = scene.add.graphics({ ...from }).setDepth(depth);
  for (let i = 0; i <= span; i += 2) {
    const kink = Math.round(7 * Math.sin((i * Math.PI) / 14));
    const x = Math.round((i * dx - kink * dy) / span);
    const y = Math.round((i * dy + kink * dx) / span);
    bolt
      .fillStyle(0x7183ff)
      .fillRect(x - 4, y - 4, 8, 8)
      .fillStyle(0xe4ffff)
      .fillRect(x - 2, y - 2, 4, 4);
  }
  scene.tweens.add({
    targets: bolt,
    duration: 360,
    alpha: 0,
    onComplete: () => bolt.destroy(),
  });
}

export function playCombo(
  scene: Phaser.Scene,
  state: GameView,
  cue: Event,
  damage: Event[],
) {
  const depth = 107 + state.map.height;
  if (cue.kind === "COMBO_MELODY") {
    for (const p of state.players) if (p.hp > 0) ward(scene, p, depth);
    return;
  }
  const target = state.enemies.find((e) => e.id === cue.targetId);
  if (!target) return;
  if (cue.kind === "COMBO_ICE")
    shards(scene, target, depth, 0x268acd, 0x87edff);
  if (cue.kind === "COMBO_SHATTER")
    shards(scene, target, depth, 0x8426cd, 0xe1b4ff);
  if (cue.kind === "COMBO_BLOOM")
    shards(scene, target, depth, 0xa51a3a, 0xffabb4);
  if (cue.kind === "COMBO_PIERCE")
    arrow(scene, target, cue.path?.length ? cue.path : [], depth);
  if (cue.kind === "COMBO_EMBERS" || cue.kind === "COMBO_JUDGMENT") {
    const fire = cue.kind === "COMBO_EMBERS";
    const center = tileCenter(target);
    sigil(scene, center, depth, fire, 0);
    for (const hit of damage) {
      if (hit.targetId === target.id) continue;
      const other = state.enemies.find((e) => e.id === hit.targetId);
      if (!other) continue;
      const next = tileCenter(other);
      if (!fire) arc(scene, center, next, depth);
      sigil(scene, next, depth, fire, 105);
    }
  }
}
