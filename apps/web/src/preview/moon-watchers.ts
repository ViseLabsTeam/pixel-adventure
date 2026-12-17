import { moonSanctuary as map, moonEnemies } from "@umbral/content";
import { designs } from "../animation/enemy-designs";
import type { MoonPoint } from "./moon-path";
import { openTerrain } from "./moon-places";

export type Watcher = (typeof moonEnemies)[number];
export const watchers = moonEnemies.filter((enemy) => enemy.hp > 0);
export const specimens = watchers.filter(
  (enemy, i) =>
    watchers.findIndex((e) => e.archetypeId === enemy.archetypeId) === i,
);

export function occupant(point: MoonPoint) {
  return watchers.find((enemy) => enemy.x === point.x && enemy.y === point.y);
}

// This is a preview-only mask. Keep the shared terrain and spawn list intact.
export const guardedTerrain = openTerrain.map((row, y) =>
  Array.from(row, (value, x) => (occupant({ x, y }) ? "0" : value)).join(""),
);

export function paintWatcher(
  ctx: CanvasRenderingContext2D,
  enemy: Watcher,
  ms: number,
) {
  designs[enemy.archetypeId].draw(ctx, "idle", ms, 70, 0, false);
}

// Cache the twelve idle poses once per archetype and board instance.
export function watcherLayer() {
  const poses = new Map<string, HTMLCanvasElement>();
  return (ctx: CanvasRenderingContext2D, frame: number) => {
    const tile = map.tileSize;
    for (const enemy of watchers) {
      const phase = (frame + enemy.x + enemy.y) % 12;
      const key = enemy.archetypeId + phase;
      let pose = poses.get(key);
      if (!pose) {
        pose = document.createElement("canvas");
        pose.width = pose.height = 200;
        const brush = pose.getContext("2d")!;
        brush.translate(100, 100);
        paintWatcher(brush, enemy, phase * 100);
        poses.set(key, pose);
      }
      const boss = enemy.archetypeId === "selene";
      const x = (enemy.x + 0.5) * tile,
        y = (enemy.y + 0.5) * tile;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#170e24d9";
      ctx.strokeStyle = boss ? "#ffe895" : "#ff839c";
      ctx.lineWidth = boss ? 4 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, boss ? 25 : 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const scale = (tile / 70) * (boss ? 1.23 : 1);
      ctx.scale(enemy.x > map.width / 2 ? -scale : scale, scale);
      ctx.drawImage(pose, -100, -125);
      ctx.restore();
    }
  };
}
