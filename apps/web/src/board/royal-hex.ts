import type Phaser from "phaser";

// La brujería comparte el tiempo de avance de la escolta. Las hebras siguen
// al guardia mientras camina, sin retrasar la resolución de sus ataques.
export function royalHex(
  scene: Phaser.Scene,
  king: Phaser.GameObjects.Container,
  escort: Phaser.GameObjects.Container[],
  depth: number,
  visible: () => boolean,
) {
  const spell = scene.add.graphics().setDepth(depth);
  const recipients = escort.map((actor) => ({
    actor,
    label: scene.add
      .text(actor.x, actor.y, "+2", {
        fontFamily: "Pixel Operator",
        fontSize: "18px",
        color: "#eeff9c",
        stroke: "#241034",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(depth + 1)
      .setVisible(false),
  }));
  const clock = { t: 0 };
  scene.tweens.add({
    targets: clock,
    t: 1,
    duration: 1080,
    onUpdate: () => {
      const t = clock.t;
      const show = visible() && king.active;
      spell.clear();
      for (const { actor, label } of recipients) {
        label.setVisible(show && actor.active && t > 0.44);
        if (!show || !actor.active) continue;
        const progress = Math.min(t * 2.1, 1);
        for (let i = 0; i < 15; i++) {
          const u = progress - i * 0.027;
          if (u < 0 || t > 0.68) continue;
          const x = king.x + (actor.x - king.x) * u;
          const y =
            king.y -
            36 +
            (actor.y - king.y + 18) * u -
            32 * Math.sin(Math.PI * u);
          spell
            .fillStyle(
              i < 3 ? 0xf3ffa8 : i % 2 ? 0x9bea62 : 0xab62f1,
              (1 - i / 16) * Math.min(1, (0.68 - t) * 5),
            )
            .fillRect(
              Math.round(x) - 2,
              Math.round(y) - 2,
              i < 3 ? 6 : 4,
              i < 3 ? 6 : 4,
            );
        }
        if (t < 0.4) continue;
        const burst = (t - 0.4) / 0.6;
        label
          .setPosition(actor.x, actor.y - 38 - burst * 28)
          .setAlpha(Math.min(1, (1 - t) * 5));
        for (let j = 0; j < 12; j++) {
          const angle = (Math.PI * j) / 6 + burst;
          const x = actor.x + Math.cos(angle) * (15 + burst * 18);
          const y =
            actor.y - 6 + 10 * Math.sin(angle) - burst * (j % 2 ? 35 : 20);
          spell
            .fillStyle(j % 2 ? 0xb0ff55 : 0xd8a1ff, 1 - burst)
            .fillRect(Math.round(x), Math.round(y), 4, 6);
        }
      }
    },
    onComplete: () => {
      spell.destroy();
      for (const { label } of recipients) label.destroy();
    },
  });
}
