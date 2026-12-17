import type Phaser from "phaser";
import { animationTimings, movementStepMs } from "@umbral/content";
import { drawGoblinPose } from "../animation/goblin-pose";
import { addPoseAtlas, type Clip } from "./pose-atlas";

export const goblinId = "goblin";
type Point = { x: number; y: number };
export function goblinAction(from: Point, to: Point) {
  return to.y < from.y ? "basicUp" : to.y > from.y ? "basicDown" : "basic";
}
const attack = Array<number>(11).fill(animationTimings.goblin.basic / 11);
export const goblinDelays = {
  idle: Array<number>(8).fill(animationTimings.goblin.idle / 8),
  walk: Array.from(
    { length: 12 },
    (_, i) =>
      Math.ceil(((i + 1) * movementStepMs) / 12) -
      Math.ceil((i * movementStepMs) / 12),
  ),
  basic: attack,
  basicUp: attack,
  basicDown: attack,
};
export function prepareGoblin(scene: Phaser.Scene) {
  const clips: Record<string, Clip> = {};
  for (const [action, delays] of Object.entries(goblinDelays)) {
    const dy = action === "basicUp" ? -1 : action === "basicDown" ? 1 : 0;
    addPoseAtlas(scene, clips, goblinId, action, delays, (ctx, ms) =>
      drawGoblinPose(ctx, dy ? "basic" : action, ms, dy ? 0 : 1, dy),
    );
  }
  return clips;
}
