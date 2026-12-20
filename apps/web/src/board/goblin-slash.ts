import type Phaser from "phaser";
import { drawGoblinImpact } from "../animation/goblin-impact";
import { criticalTime } from "./finishing-blow";
import { contactFrame } from "./camera-shots";

type Point = { x: number; y: number };
let slashId = 0;

export function launchGoblinSlash(
  scene: Phaser.Scene,
  from: Point,
  to: Point,
  depth: number,
  hit: boolean,
  reducedMotion: () => boolean,
  critical = false,
): () => void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (reducedMotion() || (!dx && !dy)) return () => {};

  // The sweep extends at most 44 px back and 56 px sideways from the target.
  const radius = 88;
  const key = "goblin-slash-" + ++slashId;
  const surface = scene.textures.createCanvas(key, radius * 2, radius * 2);
  if (!surface) return () => {};
  const ctx = surface.getContext();
  const image = scene.add.image(to.x, to.y, key).setDepth(depth);
  const cancel = () => {
    if (image.active) image.destroy();
  };
  const clock = { ms: 0 };
  const contact = critical ? 440 * contactFrame("goblin", "basic") : undefined;
  const tween = scene.tweens.add({
    targets: clock,
    ms: 440,
    duration: 440,
    onUpdate: () => {
      if (!image.active || reducedMotion()) return cancel();
      ctx.clearRect(0, 0, radius * 2, radius * 2);
      ctx.save();
      ctx.translate(radius - dx, radius - dy);
      drawGoblinImpact(ctx, criticalTime(clock.ms, 440, contact), dx, dy, hit);
      ctx.restore();
      surface.refresh();
    },
    onComplete: cancel,
  });
  // Phaser also destroys scene images on shutdown.
  image.once("destroy", () => {
    tween.stop();
    scene.textures.remove(key);
  });
  return cancel;
}
