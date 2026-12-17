import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";

type Graphics = Phaser.GameObjects.Graphics;
type Actor = Phaser.GameObjects.Container;
type Player = GameView["players"][number];
const tau = 2 * Math.PI;

function glint(g: Graphics, x: number, y: number, r: number, color: number) {
  g.fillStyle(color, 0.18).fillCircle(x, y, r);
  g.fillStyle(color).fillRect(x - r, y - 1, 2 * r, 2);
  g.fillRect(x - 1, y - r * 1.35, 2, r * 2.7);
  g.fillStyle(0xffffff).fillRect(x - 2, y - 2, 4, 4);
}

function rage(g: Graphics, strength: number, t: number) {
  const pulse = Math.sin(t * tau);
  const width = 44 + 16 * strength + 2 * pulse;
  g.fillStyle(0xf01b2a, 0.16 + strength * 0.32).fillEllipse(0, 16, width, 20);
  g.lineStyle(2, 0xff483e, 0.5 + 0.4 * strength).strokeEllipse(
    0,
    16,
    width,
    18,
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const phase = (t + i / 4 + side * 0.09 + 1) % 1;
      const x = side * (17 + i * 3 + 2 * Math.sin(phase * tau));
      const y = 16 - phase * (28 + strength * 37);
      const a = 1 - phase;
      g.fillStyle(0xf32130, a * 0.75).fillTriangle(
        x - 6,
        y,
        x + 6,
        y,
        x + 4 * side,
        y - 12 - 12 * strength,
      );
      g.fillStyle(0xff8659, a).fillRect(x - 2, y - 7, 4, 6);
    }
  }
}

export function updatePassiveAura(
  scene: Phaser.Scene,
  actor: Actor,
  player: Player,
  reduced: boolean,
) {
  const passive = player.passive;
  const strength =
    passive?.kind === "warrior" ? Math.min(1, passive.damagePercent / 45) : 0;
  const focused = passive?.kind === "archer" && passive.focused;
  const current = actor.getByName("passive-aura");
  const signature = [strength, focused, reduced].join("-");
  if (player.hp <= 0 || (!strength && !focused)) {
    current?.destroy();
    return;
  }
  if (current?.getData("signature") === signature) return;
  current?.destroy();
  const g = scene.add
    .graphics()
    .setName("passive-aura")
    .setData("signature", signature);
  if (focused) actor.add(g);
  else actor.addAt(g, 0);
  const clock = { t: 0 };
  const draw = () => {
    g.clear();
    if (!focused) return rage(g, strength, clock.t);
    const pulse = (1 + Math.cos(clock.t * tau)) / 2;
    glint(g, 22, -41, 4 + 6 * pulse, 0x77ff92);
    glint(g, 30, -28, 6 - 3 * pulse, 0xb2ff86);
  };
  draw();
  if (reduced) return;
  const tween = scene.tweens.add({
    targets: clock,
    t: 1,
    duration: 1450,
    repeat: -1,
    onUpdate: draw,
  });
  g.once("destroy", () => tween.stop());
}

function guard(g: Graphics, protector: Actor, ally: Actor, t: number) {
  const x = protector.x - ally.x;
  const y = protector.y - ally.y;
  g.lineStyle(10, 0xffad29, 0.35).lineBetween(0, 0, x, y);
  g.lineStyle(3, 0xffec92).lineBetween(0, 0, x, y);
  for (let i = 0; i < 3; i++) {
    const s = (t + i / 3) % 1;
    glint(g, x * s, y * s, 5, 0xffda54);
  }
  g.fillStyle(0x6b4215, 0.85)
    .fillRect(-10, -12, 20, 16)
    .fillTriangle(-10, 4, 10, 4, 0, 12);
  g.lineStyle(2, 0xffdb72)
    .beginPath()
    .moveTo(-10, -12)
    .lineTo(10, -12)
    .lineTo(10, 4)
    .lineTo(0, 12)
    .lineTo(-10, 4)
    .closePath()
    .strokePath();
  glint(g, 0, -2, 6, 0xffda54);
}

function reaction(g: Graphics, name: string, t: number) {
  const [first, second] =
    name === "Superconducción"
      ? [0xc08aff, 0x82faff]
      : name === "Explosión tóxica"
        ? [0xb5ff4e, 0xffaf37]
        : name === "Combustión"
          ? [0xff5735, 0xffdc59]
          : [0xff8341, 0x71eaff];
  const spread = 1 - (1 - t) ** 3;
  for (let i = 0; i < 20; i++) {
    const color = i % 2 ? first : second;
    const angle = (i * tau) / 20 + t * (i % 2 ? -0.3 : 0.3);
    const distance = 12 + spread * (22 + (i % 3) * 10);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance + t * t * 24 - t * 16;
    if (i % 4 < 2) glint(g, x, y, 5 - 2 * t, color);
    else
      g.fillStyle(color).fillTriangle(
        x,
        y,
        x * 0.64 - 2,
        y * 0.64 - 2,
        x * 0.64 + 3,
        y * 0.64 + 3,
      );
  }
}

export function showPassiveImpact(
  scene: Phaser.Scene,
  cue: GameView["events"][number],
  source: Actor,
  target: Actor,
  depth: number,
  reduced: () => boolean,
) {
  if (reduced()) return;
  const g = scene.add.graphics().setDepth(depth);
  const clock = { t: 0 };
  const draw = () => {
    if (reduced() || !source.active || !target.active) return g.destroy();
    g.clear()
      .setPosition(target.x, target.y - 10)
      .setAlpha(Math.min(1, (1 - clock.t) * 2));
    if (cue.kind === "GUARD") guard(g, source, target, clock.t);
    else reaction(g, cue.text, clock.t);
  };
  const tween = scene.tweens.add({
    targets: clock,
    t: 1,
    duration: 850,
    onUpdate: draw,
    onComplete: () => g.destroy(),
  });
  g.once("destroy", () => tween.stop());
  draw();
}
