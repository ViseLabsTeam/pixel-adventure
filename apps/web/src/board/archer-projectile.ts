import type Phaser from "phaser";
import { amberFlight } from "../animation/amber-flight";
import { arrowPosition } from "../animation/arrow-path";
import type { Flight } from "./attack-flight";
import { criticalTime } from "./finishing-blow";

type Point = { x: number; y: number };
let shot = 0;

function drawArrow(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | HTMLCanvasElement,
  plan: Flight,
  ms: number,
  distance: number,
) {
  amberFlight(ctx, plan, ms, distance);
  const time = ms - plan.delay;
  const elapsed = time - plan.duration;
  if (time < 0 || elapsed >= 190) return;
  const progress = time / plan.duration;
  ctx.rotate(plan.angle);
  if (elapsed < 0) {
    const point = arrowPosition(distance, progress, plan.angle);
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle);
  } else ctx.translate(distance, 0);
  const frame =
    elapsed < 0 ? Math.min(3, Math.floor(progress * 4)) : elapsed < 90 ? 4 : 5;
  const size = elapsed < 0 ? 46 : 65;
  ctx.drawImage(
    sheet,
    frame * 100,
    0,
    100,
    100,
    -size / 2,
    -size / 2,
    size,
    size,
  );
}

export function launchArcherArrow(
  scene: Phaser.Scene,
  plan: Flight,
  from: Point,
  to: Point,
  depth: number,
  actorDepth?: number,
  reducedMotion?: () => boolean,
  critical = false,
) {
  if (!scene.textures.exists("goblin-arrow")) return;
  const sheet = scene.textures.get("goblin-arrow").getSourceImage();
  if (
    !(sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement)
  )
    return;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const padding = 100;
  const width = Math.ceil(Math.abs(to.x - from.x)) + 2 * padding;
  const height = Math.ceil(Math.abs(to.y - from.y)) + 2 * padding;
  const x = Math.min(from.x, to.x) - padding;
  const y = Math.min(from.y, to.y) - padding;
  const key = "archer-flight-" + ++shot;
  const surface = scene.textures.createCanvas(key, width, height);
  if (!surface) return;
  const ctx = surface.getContext();
  ctx.imageSmoothingEnabled = false;
  const behind = plan.action === "basicUp" && actorDepth !== undefined;
  const image = scene.add
    .image(x, y, key)
    .setOrigin(0)
    .setDepth(behind ? actorDepth - 0.01 : depth);
  const end = plan.delay + plan.duration;
  const paint = (ms: number) => {
    if (reducedMotion?.()) {
      image.setVisible(false);
      return;
    }
    if (ms < plan.delay - 180) return;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(from.x - x, from.y - y);
    const frame =
      critical && ms > plan.delay
        ? plan.delay +
          criticalTime(ms - plan.delay, plan.duration, plan.duration)
        : ms;
    drawArrow(ctx, sheet, plan, frame, distance);
    ctx.restore();
    surface.refresh();
  };
  const clock = { ms: 0 };
  // The actor's completion event decides whether an impact may be drawn.
  let tween = scene.tweens.add({
    targets: clock,
    ms: end,
    duration: end,
    onUpdate: () => paint(Math.min(clock.ms, end - 0.01)),
  });
  image.once("destroy", () => {
    if (tween.isPlaying()) tween.stop();
    scene.textures.remove(key);
  });
  return (hit: boolean) => {
    if (!image.active) return;
    if (tween.isPlaying()) tween.stop();
    if (!hit) return image.destroy();
    image.setDepth(depth);
    clock.ms = end;
    paint(end);
    tween = scene.tweens.add({
      targets: clock,
      ms: end + 300,
      duration: 300,
      onUpdate: () => paint(clock.ms),
      onComplete: () => image.destroy(),
    });
  };
}
