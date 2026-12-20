import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";

type Graphics = Phaser.GameObjects.Graphics;
type Event = GameView["events"][number];

// Alma de dos tonos, ojos huecos y tres jirones. Cada punto mide dos píxeles.
export function soul(g: Graphics, x: number, y: number) {
  g.fillStyle(0x291d46)
    .fillRect(x - 8, y - 9, 16, 15)
    .fillRect(x - 6, y - 11, 12, 4);
  g.fillStyle(0x42d699)
    .fillRect(x - 6, y - 7, 12, 12)
    .fillRect(x - 4, y - 9, 8, 2)
    .fillRect(x - 6, y + 5, 2, 4)
    .fillRect(x - 2, y + 5, 4, 2)
    .fillRect(x + 4, y + 5, 2, 4);
  g.fillStyle(0xc6ffe2)
    .fillRect(x - 4, y - 7, 8, 8)
    .fillRect(x - 6, y - 5, 12, 4)
    .fillRect(x - 2, y + 1, 4, 2);
  g.fillStyle(0x321741)
    .fillRect(x - 4, y - 3, 3, 3)
    .fillRect(x + 1, y - 3, 3, 3);
}

export function playSpirits(
  scene: Phaser.Scene,
  state: GameView,
  events: Event[],
) {
  const totals = new Map<string, { x: number; y: number; amount: number }>();
  for (const e of events) {
    const binding = e.kind === "BIND_SPIRIT",
      heal = e.kind === "SPIRIT_TITHE";
    if (!binding && !heal && e.kind !== "SPIRIT_STRIKE") continue;
    if (!e.path?.[0] || !e.targetId || !e.amount) continue;
    const unit = heal
      ? state.players.find((p) => p.id === e.targetId)
      : state.enemies.find((p) => p.id === e.targetId);
    if (!unit) continue;
    const origin = tileCenter(e.path[0]),
      end = tileCenter(e.path[1] ?? unit);
    const fx = scene.add.graphics().setDepth(97 + state.map.height);
    const travel = { t: 0 };
    const color = heal ? 0x62f9c5 : 0xbb79ff;
    const arc = binding
      ? 42
      : 22 + Math.min(36, Math.abs(end.x - origin.x) * 0.1);
    function draw() {
      fx.clear();
      for (let i = 6; i >= 0; i--) {
        const t = Math.max(0, travel.t - i * 0.037);
        const x = Math.round(origin.x + (end.x - origin.x) * t);
        const y = Math.round(
          origin.y +
            (end.y - origin.y) * t -
            arc * Math.sin(t * Math.PI) -
            t * 18,
        );
        fx.fillStyle(color, 0.82 - i * 0.11).fillRect(
          x - 4,
          y - 3,
          8 - i,
          8 - i,
        );
        if (!i) soul(fx, x, y);
      }
    }
    scene.tweens.add({
      targets: travel,
      t: 1,
      duration: binding ? 550 : 420,
      onUpdate: draw,
      onComplete: () => fx.destroy(),
    });
    if (!binding)
      totals.set(unit.id, {
        ...end,
        amount:
          (totals.get(unit.id)?.amount ?? 0) + (heal ? e.amount : -e.amount),
      });
  }
  // Una sola cifra por blanco, incluso si toda la legión coincide en él.
  for (const { x, y, amount } of totals.values()) {
    const label = scene.add
      .text(x, y - 23, (amount > 0 ? "+" : "") + amount + " PV", {
        fontFamily: "Pixel Operator",
        fontSize: "19px",
        color: amount > 0 ? "#85ffcb" : "#e2aaff",
        stroke: "#160e25",
        strokeThickness: 4,
      })
      .setDepth(100 + state.map.height)
      .setOrigin(0.5)
      .setAlpha(0);
    scene.tweens.add({
      targets: label,
      delay: 320,
      alpha: 1,
      y: y - 50,
      duration: 310,
      yoyo: true,
      onComplete: () => label.destroy(),
    });
  }
}
