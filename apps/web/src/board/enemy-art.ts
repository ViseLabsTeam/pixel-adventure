import type Phaser from "phaser";
import { isMoonId, movementStepMs } from "@umbral/content";
import { moonImpactMs } from "../animation/moon-effects";
import { designs, type DesignId } from "./forge-art";
import { contactFrame } from "./camera-shots";
import { criticalTime } from "./finishing-blow";
import { addPoseAtlas, type Clip } from "./pose-atlas";

export function prepareEnemy(scene: Phaser.Scene, id: DesignId) {
  const clips: Record<string, Clip> = {};
  for (const [action, duration] of [
    ["idle", 1200],
    ["walk", movementStepMs],
  ] as const) {
    const delays = Array<number>(duration / 100).fill(100);
    addPoseAtlas(
      scene,
      clips,
      id,
      action,
      delays,
      (ctx, ms) => designs[id].draw(ctx, action, ms, 70, 0, false),
      200,
    );
  }
  return clips;
}

type Point = { x: number; y: number };
let serial = 0;
export function playEnemyAttack(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  id: DesignId,
  from: Point,
  to: Point,
  depth: number,
  duration: number,
  hit: boolean,
  reducedMotion: () => boolean,
  impact: () => void,
  done: () => void,
  phase: 1 | 2 | 3 = 1,
  critical = false,
) {
  const key = "enemy-strike-" + ++serial;
  const body = scene.textures.createCanvas(key, 240, 240);
  const fxSize = designs[id].range === 3 ? 630 : 420;
  const fx = scene.textures.createCanvas(key + "-fx", fxSize, fxSize);
  if (!body || !fx) {
    if (body) scene.textures.remove(key);
    if (fx) scene.textures.remove(key + "-fx");
    scene.time.delayedCall(duration, () => {
      impact();
      done();
    });
    return;
  }
  const actor = sprite.parentContainer;
  const pose = scene.add.image(0, 0, key);
  actor.addAt(pose, actor.getIndex(sprite));
  const effect = scene.add.image(from.x, from.y, key + "-fx").setDepth(depth);
  sprite.setVisible(false);
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const clock = { ms: 0 };
  const contact = critical ? contactFrame(id, "basic") * duration : undefined;
  const render = (
    surface: Phaser.Textures.CanvasTexture,
    effectsOnly: boolean,
  ) => {
    const ctx = surface.getContext();
    const size = surface.width;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    designs[id].draw(
      ctx,
      "basic",
      criticalTime(clock.ms, duration, contact),
      dx,
      dy,
      effectsOnly,
      hit,
      effectsOnly,
      phase,
    );
    ctx.restore();
    surface.refresh();
  };
  let resolved = false;
  const hitTime = isMoonId(id) ? moonImpactMs : id === "host" ? 760 : duration;
  const resolve = () => {
    if (resolved) return;
    resolved = true;
    impact();
  };
  const finishPose = () => {
    if (!pose.active) return;
    if (sprite.active) sprite.setVisible(true);
    pose.destroy();
  };
  const update = () => {
    if (reducedMotion()) {
      effect.destroy();
      return;
    }
    if (clock.ms >= hitTime) resolve();
    if (clock.ms >= duration) finishPose();
    else if (pose.active) render(body, false);
    render(fx, true);
  };
  // El orbe deja una estela durante la pausa de resultado.
  const end = duration + (id === "wisp" && hit ? 300 : 0);
  const tween = scene.tweens.add({
    targets: clock,
    ms: end,
    duration: end,
    onUpdate: update,
    onComplete: () => effect.destroy(),
  });
  effect.once("destroy", () => {
    tween.stop();
    if (scene.sys.isActive()) {
      finishPose();
      resolve();
      done();
    }
    scene.textures.remove(key);
    scene.textures.remove(key + "-fx");
  });
  update();
}
