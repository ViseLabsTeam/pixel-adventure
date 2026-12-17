import type Phaser from "phaser";
import type { EnemyView } from "@umbral/protocol";
import { TILE_SIZE, tileCenter } from "./camera-geometry";

type Vision = NonNullable<EnemyView["vision"]>;
type State = Vision["state"];
const colors = {
  idle: { priority: 0, fill: 0xe8ad46, line: 0xffdb86 },
  searching: { priority: 1, fill: 0xff862f, line: 0xffb65b },
  alert: { priority: 2, fill: 0xe34838, line: 0xff8269 },
};
const directions = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] } as const;

// Never fill gaps between samples. Walls and blind spots are resolved on the
// server. A shared tile gets the strongest color once, regardless of order.
export function visionPlan(enemies: EnemyView[]) {
  const cells = new Map<string, { x: number; y: number; state: State }>();
  const watchers = new Map<string, Vision>();
  let searching = 0,
    alert = 0;
  for (const { id, hp, vision } of enemies) {
    if (hp <= 0 || !vision) continue;
    watchers.set(id, vision);
    if (vision.state === "searching") searching++;
    if (vision.state === "alert") alert++;
    for (const { x, y } of vision.cells) {
      const key = x + "," + y;
      const existing = cells.get(key);
      if (
        !existing ||
        colors[vision.state].priority > colors[existing.state].priority
      )
        cells.set(key, { x, y, state: vision.state });
    }
  }
  return { cells, watchers, searching, alert };
}

export function paintCones(
  g: Phaser.GameObjects.Graphics,
  enemies: EnemyView[],
  plan: ReturnType<typeof visionPlan>,
) {
  const signature = JSON.stringify(
    enemies.map((e) => [e.x, e.y, plan.watchers.get(e.id)]),
  );
  if (g.getData("signature") === signature) return;
  g.clear().setData("signature", signature);
  const half = TILE_SIZE / 2;
  for (const cell of plan.cells.values()) {
    const { x, y } = tileCenter(cell);
    const color = colors[cell.state];
    g.fillStyle(color.fill, 0.21).fillRect(
      x - half + 1,
      y - half + 1,
      TILE_SIZE - 2,
      TILE_SIZE - 2,
    );
    // Outline the actual perimeter, including the edges of holes in the cone.
    for (const [dx, dy] of Object.values(directions)) {
      const neighbor = plan.cells.get(cell.x + dx + "," + (cell.y + dy));
      if (neighbor?.state === cell.state) continue;
      const cx = x + dx * (half - 2),
        cy = y + dy * (half - 2);
      const horizontal = dy !== 0;
      g.fillStyle(color.line, 0.86).fillRect(
        cx - (horizontal ? half - 1 : 1),
        cy - (horizontal ? 1 : half - 1),
        horizontal ? TILE_SIZE - 2 : 2,
        horizontal ? 2 : TILE_SIZE - 2,
      );
    }
  }
  // Only draw a directional chevron on an actual visible cell.
  for (const enemy of enemies) {
    const vision = plan.watchers.get(enemy.id);
    if (!vision) continue;
    const [dx, dy] = directions[vision.facing];
    const near = vision.cells.find(
      (p) => p.x === enemy.x + dx && p.y === enemy.y + dy,
    );
    if (!near) continue;
    const { x, y } = tileCenter(near);
    for (const side of [-1, 1]) {
      for (const [width, color] of [
        [7, 0x201909],
        [3, colors[vision.state].line],
      ]) {
        g.lineStyle(width, color, 0.95).lineBetween(
          x - dx * 8 + side * dy * 10,
          y - dy * 8 + side * dx * 10,
          x + dx * 2,
          y + dy * 2,
        );
      }
    }
  }
}

const glyphs = {
  searching: ["01110", "11011", "00011", "00110", "00100", "00000", "00100"],
  alert: ["01110", "01110", "01110", "00100", "00100", "00000", "00100"],
};

export function updateVisionMarker(
  scene: Phaser.Scene,
  actor: Phaser.GameObjects.Container,
  vision: Vision | undefined,
  healthY: number,
  crowded: boolean,
) {
  const old = actor.getByName(
    "vision-marker",
  ) as Phaser.GameObjects.Graphics | null;
  if (!vision || vision.state === "idle") {
    old?.destroy();
    return;
  }
  const marker = old ?? scene.add.graphics().setName("vision-marker");
  if (!old) actor.add(marker);
  // Leave room for health and status icons. In a vertical queue use the
  // shoulder opposite the status stack instead of the front actor's face.
  const badges = actor.getByName(
    "combat-status",
  ) as Phaser.GameObjects.Container | null;
  const side = badges && badges.x < 0 ? 1 : -1;
  const rows = badges ? Math.ceil(badges.length / 3) : 0;
  marker.setPosition(
    crowded ? side * 34 : 0,
    crowded ? -33 : healthY - 18 - 20 * rows,
  );
  if (marker.getData("state") === vision.state) return;
  const color = vision.state === "alert" ? 0xff6955 : 0xffcf56;
  marker.clear().setData("state", vision.state);
  marker
    .fillStyle(0x131614)
    .fillRoundedRect(-13, -14, 26, 28, 5)
    .fillTriangle(-5, 12, 5, 12, 0, 18);
  marker.lineStyle(2, color).strokeRoundedRect(-11, -12, 22, 24, 4);
  marker.fillStyle(color);
  glyphs[vision.state].forEach((row, i) => {
    for (let j = 0; j < row.length; j++)
      if (row[j] === "1") marker.fillRect(j * 3 - 7, i * 3 - 10, 3, 3);
  });
}
