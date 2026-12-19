import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";

type Event = GameView["events"][number];
type Point = { x: number; y: number };

function ice(scene: Phaser.Scene, point: Point, depth: number) {
  const center = tileCenter(point);
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * i) / 8;
    const radius = i % 2 ? 52 : 86;
    const shard = scene.add
      .graphics({ ...center })
      .setDepth(depth)
      .setRotation(angle);
    shard
      .fillStyle(0x268acd)
      .fillRect(-5, -13, 10, 18)
      .fillRect(-2, -20, 4, 28);
    shard.fillStyle(0x87edff).fillRect(-4, -12, 5, 14).fillRect(-2, -17, 3, 5);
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

export function playCombo(scene: Phaser.Scene, state: GameView, cue: Event) {
  const depth = 107 + state.map.height;
  if (cue.kind === "COMBO_MELODY") {
    for (const p of state.players) if (p.hp > 0) ward(scene, p, depth);
    return;
  }
  const target = state.enemies.find((e) => e.id === cue.targetId);
  if (!target) return;
  if (cue.kind === "COMBO_ICE") ice(scene, target, depth);
  if (cue.kind === "COMBO_PIERCE")
    arrow(scene, target, cue.path?.length ? cue.path : [], depth);
}
