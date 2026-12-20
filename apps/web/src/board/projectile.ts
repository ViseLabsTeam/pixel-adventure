import type Phaser from "phaser";
import type { Flight } from "./attack-flight";
import { launchArcherArrow } from "./archer-projectile";
import { criticalTime } from "./finishing-blow";

function spectralOrb(scene: Phaser.Scene) {
  const orb = scene.add.graphics();
  orb.fillStyle(0x9b60ff, 0.4).fillCircle(0, 0, 15);
  orb.fillStyle(0x6338bc).fillTriangle(-32, 0, 3, -10, 3, 10);
  orb.fillStyle(0x46e6ed).fillCircle(0, 0, 9).fillRect(-21, -2, 20, 4);
  orb
    .fillStyle(0xeeffff)
    .fillCircle(2, -1, 5)
    .fillRect(-30, 4, 4, 4)
    .fillRect(-24, -8, 3, 3);
  return orb;
}

export function launchProjectile(
  scene: Phaser.Scene,
  plan: Flight,
  from: { x: number; y: number },
  to: { x: number; y: number },
  depth: number,
  actorDepth?: number,
  reducedMotion?: () => boolean,
  critical = false,
) {
  if (plan.kind === "arrow")
    return launchArcherArrow(
      scene,
      plan,
      from,
      to,
      depth,
      actorDepth,
      reducedMotion,
      critical,
    );
  const projectile = spectralOrb(scene);
  projectile
    .setPosition(
      from.x + 30 * Math.cos(plan.angle),
      from.y + 30 * Math.sin(plan.angle),
    )
    .setRotation(plan.angle)
    .setDepth(depth)
    .setVisible(false);
  const tween = scene.tweens.add({
    targets: projectile,
    x: to.x,
    y: to.y,
    delay: plan.delay,
    duration: plan.duration,
    ease: critical ? (t: number) => criticalTime(t, 1, 1) : "Linear",
    onStart: () => projectile.setVisible(true),
  });
  // El final del gesto manda incluso si un cuadro se demora.
  return () => {
    tween.stop();
    projectile.destroy();
  };
}
