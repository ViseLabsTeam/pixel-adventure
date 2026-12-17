import type Phaser from "phaser";
import {
  combatBadges,
  effectSymbols,
  type Badge,
  type Combatant,
} from "../ui/combat-effects";

// All actors share a bounded set of small textures, one per icon and duration.
function markerTexture(scene: Phaser.Scene, badge: Badge) {
  const key = "status-" + badge.kind + "-" + badge.value;
  if (scene.textures.exists(key)) return key;
  const width = badge.kind === "ward" ? 44 : 24;
  const texture = scene.textures.createCanvas(key, width * 2, 36);
  if (!texture) return;
  const { path, color } = effectSymbols[badge.kind];
  const ctx = texture.getContext();
  ctx.scale(2, 2);
  ctx.fillStyle = "#0b131c";
  ctx.fillRect(0, 0, width, 18);
  ctx.strokeStyle = color;
  ctx.save();
  ctx.translate(1, 2);
  ctx.scale(0.7, 0.7);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.5;
  ctx.stroke(new Path2D(path));
  ctx.restore();
  ctx.fillStyle = color;
  ctx.font = "bold 12px sans-serif";
  ctx.fillText(badge.value, 15, 13);
  texture.refresh();
  return key;
}

export function updateMarkers(
  scene: Phaser.Scene,
  actor: Phaser.GameObjects.Container,
  entity: Combatant,
  healthY: number,
  entities: Combatant[],
) {
  const badges = combatBadges(entity);
  const layer = actor.getByName(
    "combat-status",
  ) as Phaser.GameObjects.Container | null;
  if (!badges.length) {
    layer?.destroy();
    return;
  }
  // A neighbouring actor's feet sit exactly where the top row would go.
  const occupied = (dx: number, dy: number) =>
    entities.some(
      (other) => other.x === entity.x + dx && other.y === entity.y + dy,
    );
  const side = !occupied(0, -1)
    ? 0
    : occupied(1, 0) && !occupied(-1, 0)
      ? -1
      : 1;
  const crowded = side !== 0 && occupied(side, 0);
  const signature = [
    side,
    crowded,
    ...badges.map((b) => b.kind + b.value),
  ].join("-");
  if (layer?.getData("signature") === signature) return;
  layer?.destroy();
  const group = scene.add
    .container(side * (crowded ? 24 : 36), side ? -12 : healthY - 11)
    .setName("combat-status")
    .setData("signature", signature);
  actor.add(group);
  if (side) {
    const rows = Math.min(4, badges.length);
    const scale = crowded ? 0.72 : 0.9;
    group.setScale(scale);
    badges.forEach((badge, i) => {
      const texture = markerTexture(scene, badge);
      if (!texture) return;
      const y = ((i % rows) - (rows - 1) / 2) * 19;
      const x = side * Math.floor(i / rows) * 25;
      group.add(
        scene.add
          .image(x, y, texture)
          .setOrigin(side > 0 ? 0 : 1, 0.5)
          .setScale(0.5),
      );
    });
    return;
  }
  const columns = badges.some((b) => b.kind === "ward") ? 2 : 3;
  badges.forEach((badge, i) => {
    const texture = markerTexture(scene, badge);
    if (!texture) return;
    const column = i % columns;
    const count = Math.min(columns, badges.length - i + column);
    const x =
      count === 1
        ? 0
        : badge.kind === "ward"
          ? 13
          : (column - (count - 1) / 2) * 25 - (columns === 2 ? 10 : 0);
    group.add(
      scene.add.image(x, -19 * Math.floor(i / columns), texture).setScale(0.5),
    );
  });
}

export function showPeriodicDamage(
  scene: Phaser.Scene,
  actor: Phaser.GameObjects.Container,
  amount: number,
  depth: number,
) {
  const label = scene.add
    .text(actor.x, actor.y - 34, "−" + amount, {
      fontFamily: "sans-serif",
      fontSize: "19px",
      fontStyle: "bold",
      color: "#ffcb97",
      stroke: "#291319",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(depth);
  scene.tweens.add({
    targets: label,
    alpha: 0,
    y: actor.y - 74,
    duration: 950,
    onComplete: () => label.destroy(),
  });
}
