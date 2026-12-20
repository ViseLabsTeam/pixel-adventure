import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { dodgeOffset } from "./outcome-presentation";

type Actor = Phaser.GameObjects.Container;
type Hero = GameView["players"][number]["classId"];
type Graphics = Phaser.GameObjects.Graphics;
type Point = { x: number; y: number };

export function criticalFlash(
  scene: Phaser.Scene,
  target: Actor,
  depth: number,
) {
  const flash = scene.add
    .graphics()
    .setPosition(target.x, target.y - 12)
    .setDepth(depth);
  for (let i = 0; i < 12; i++) {
    const theta = ((i + 0.5) * Math.PI) / 6;
    const x = Math.cos(theta),
      y = Math.sin(theta);
    const r = i % 3 ? 18 : 28;
    flash
      .fillStyle(0xff9c22)
      .fillTriangle(-y * 5, x * 5, y * 5, -x * 5, r * x, r * y);
    flash
      .fillStyle(0xfff9aa)
      .fillTriangle(-y * 2, x * 2, y * 2, -x * 2, r * x * 0.83, r * y * 0.83);
  }
  flash.fillStyle(0xffffff).fillCircle(0, 0, 6);
  return flash;
}

export function playDodge(
  scene: Phaser.Scene,
  from: Point,
  target: Actor,
  text: string,
  depth: number,
  duration: number,
  reduced: () => boolean,
  done: () => void,
) {
  const visual = (target.getByName("sprite") ??
    target.getByName("impact-visual")) as
    | Phaser.GameObjects.Sprite
    | Actor
    | null;
  if (!visual || !target.active || reduced()) return done();
  const base = { x: visual.x, y: visual.y };
  const trail = scene.add
    .graphics()
    .setPosition(target.x, target.y - 14)
    .setDepth(depth);
  const label = scene.add
    .text(target.x, target.y - 40, text, {
      fontFamily: "Pixel Operator",
      fontSize: "19px",
      color: "#aaffe4",
      stroke: "#132333",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(depth + 1);
  const clock = { t: 0 };
  const tween = scene.tweens.add({
    targets: clock,
    t: 1,
    duration,
    onUpdate: () => {
      if (reduced() || !visual.active || !target.active) return trail.destroy();
      const t = clock.t;
      const offset = dodgeOffset(from, target, Math.min(1, t * 1.55));
      visual.setPosition(base.x + offset.x, base.y + offset.y);
      label.setY(target.y - 40 - 36 * t).setAlpha(Math.min(1, (1 - t) * 3));
      trail.clear();
      for (let i = -1; i <= 1; i++) {
        const start = i * 8;
        trail
          .lineStyle(2, 0x8dffe1, Math.max(0, 1 - t * 1.6))
          .lineBetween(
            start - offset.x * 0.55,
            start - offset.y * 0.55,
            start + offset.x,
            start + offset.y,
          );
      }
    },
    onComplete: () => trail.destroy(),
  });
  trail.once("destroy", () => {
    tween.stop();
    if (visual.active) visual.setPosition(base.x, base.y);
    label.destroy();
    if (scene.sys.isActive()) done();
  });
}

// Local +X points along the line from the responding hero to the attacker.
function drawCounter(g: Graphics, hero: Hero, x: number, t: number) {
  if (hero === "archer") {
    g.lineStyle(6, 0x4be48c, 0.45).lineBetween(x - 42, 0, x, 0);
    g.lineStyle(2, 0xf7ffd9).lineBetween(x - 25, 0, x, 0);
    g.fillStyle(0xc9ff9c).fillTriangle(x, 0, x - 11, -5, x - 11, 5);
    for (const side of [-1, 1])
      g.lineStyle(3, 0x59c88e).lineBetween(x - 18, 0, x - 25, side * 5);
  } else if (hero === "druid" || hero === "bard") {
    const bard = hero === "bard";
    for (let i = 8; i >= 0; i--) {
      const y = Math.sin(t * 18 + i * 0.73) * 5;
      g.fillStyle(bard ? 0xfbb15f : 0x68e9b0, 1 - i / 9).fillRect(
        x - i * 5,
        y,
        7,
        6,
      );
      if (bard && i % 3 === 0) g.fillRect(x - i * 5 + 5, y - 8, 2, 10);
      else if (!bard)
        g.fillTriangle(
          x - i * 5,
          y,
          x - i * 5 + 10,
          y + 3,
          x - i * 5 - 4,
          y + (i % 2 ? 11 : -11),
        );
    }
  } else if (hero === "necromancer") {
    for (let i = 9; i >= 0; i--) {
      const y = Math.sin(t * 12 - i * 0.55) * i;
      g.fillStyle(i % 2 ? 0x9158e6 : 0x54fbbb, 1 - i / 10).fillRect(
        x - 5 * i - 3,
        y - 3,
        7,
        7,
      );
    }
    g.fillStyle(0xe1fff9)
      .fillRect(x - 4, -5, 9, 10)
      .fillRect(x + 5, -2, 4, 4);
  } else if (hero === "mage") {
    for (let i = 11; i >= 0; i--) {
      const y = Math.sin(t * 16 - i * 0.55) * i * 0.8;
      g.fillStyle(i % 2 ? 0x89eaff : 0x917aff, 1 - i / 12).fillCircle(
        x - i * 4,
        y,
        6 - i * 0.4,
      );
    }
    g.fillStyle(0x4776fc, 0.4).fillCircle(x, 0, 13);
    g.fillStyle(0xeeffff).fillCircle(x, 0, 6);
  } else {
    const color = hero === "paladin" ? 0xffd24c : 0xff6546;
    const span = 16 + 15 * t;
    for (let i = -span; i <= span; i += 2) {
      const edge = x - 0.03 * i * i;
      const size = 1 + 4 * (1 - Math.abs(i) / span);
      g.fillStyle(color, 0.7).fillCircle(edge - 4, i, size + 2);
      g.fillStyle(0xfff7c5).fillCircle(edge, i, size);
    }
  }
}

export function playCounter(
  scene: Phaser.Scene,
  hero: Hero,
  source: Actor,
  target: Actor,
  depth: number,
  duration: number,
  reduced: () => boolean,
  land: () => void,
) {
  if (reduced() || !source.active || !target.active) return land();
  const dx = target.x - source.x,
    dy = target.y - source.y;
  const distance = Math.hypot(dx, dy);
  const g = scene.add
    .graphics()
    .setDepth(depth)
    .setPosition(source.x, source.y - 14)
    .setRotation(Math.atan2(dy, dx));
  const clock = { t: 0 };
  const tween = scene.tweens.add({
    targets: clock,
    t: 1,
    duration,
    onUpdate: () => {
      if (reduced() || !source.active || !target.active) return g.destroy();
      drawCounter(g.clear(), hero, 18 + (distance - 18) * clock.t, clock.t);
    },
    onComplete: () => g.destroy(),
  });
  g.once("destroy", () => {
    tween.stop();
    if (scene.sys.isActive()) land();
  });
}
