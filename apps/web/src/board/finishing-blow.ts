import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { isDamagingImpact } from "./impact-knockback";

type Hit = GameView["events"][number];

// Retimar únicamente el dibujo del ataque. El reloj de Phaser, la entrada,
// el sonido, el contacto exacto y los extremos del clip siguen sin cambios.
export function criticalTime(ms: number, duration: number, contact?: number) {
  if (contact === undefined || ms <= 0 || ms >= duration) return ms;
  const radius = Math.min(
    460,
    duration * 0.32,
    ms < contact ? contact : duration - contact,
  );
  const delta = ms - contact;
  if (radius <= 0 || Math.abs(delta) >= radius) return ms;
  const weight = 1 - (delta / radius) ** 2;
  return ms - delta * 0.82 * weight * weight;
}

export function isExecution(
  event: Hit,
  enemy: boolean,
  before: number,
  after: number,
) {
  return (
    enemy &&
    before > 0 &&
    after === 0 &&
    (event.kind === "ATTACK" || event.kind === "COUNTER") &&
    isDamagingImpact(event) &&
    (event.amount ?? 0) >= before
  );
}

// Fractura sobre la casilla de la baja. Una sola capa y el mismo reloj
// que la barra de vida, incluso si la habilidad derriba a varios enemigos.
export function drawExecution(
  g: Phaser.GameObjects.Graphics,
  t: number,
  side: number,
  critical: boolean,
) {
  const gold = critical ? 0xffda57 : 0xff9656;
  const core = critical ? 0xffffe6 : 0xffecd1;
  const shade = critical ? 0xb44823 : 0x972943;
  const pixel = (n: number) => Math.round(n / 2) * 2;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  g.clear();
  const cut = clamp((t - 0.08) / 0.33);
  const fade = clamp((1 - t) * 3);
  const split = clamp((t - 0.31) / 0.54);
  if (cut > 0 && t < 0.68) {
    const brightness = clamp((0.68 - t) * 4);
    for (let i = -17; i <= 17; i++) {
      if ((i + 17) / 34 > cut) break;
      const x = side * i * 2,
        y = -i * 2;
      const r = 2 + pixel(4 * (1 - Math.abs(i / 17)) * brightness);
      g.fillStyle(0x291327, 0.82 * brightness).fillRect(
        x - 2,
        y - r - 2,
        6,
        2 * r + 4,
      );
      g.fillStyle(gold, brightness).fillRect(x, y - r, 2, 2 * r);
      g.fillStyle(core, brightness).fillRect(x, y - 1, 2, 3);
    }
  }
  if (t > 0.26) {
    // Dos mitades del sello se abren y se deshacen en brasas.
    const radius = 10 + pixel(9 * split);
    for (const s of [-1, 1]) {
      for (let y = -radius; y <= radius; y += 2) {
        const x = s * (radius - Math.abs(y) + pixel(split * 11));
        const a = clamp(1 - split * 1.15);
        g.fillStyle(shade, a).fillRect(x - 2, y - 2, 5, 5);
        g.fillStyle(core, a).fillRect(x, y, 2, 2);
      }
    }
    for (let i = 0; i < (critical ? 24 : 16); i++) {
      const p = clamp((t - 0.26 - (i % 4) * 0.034) / 0.63);
      const angle = i * 2.4,
        reach = (17 + ((i * 7) % 22)) * p * (2 - p);
      const x = pixel(Math.cos(angle) * reach);
      const y = pixel(Math.sin(angle) * reach * 0.7 - 32 * p * p);
      if (p === 0 || p === 1) continue;
      g.fillStyle(shade, fade * 0.8).fillRect(x, y + 2, 2, 6);
      g.fillStyle(i % 3 ? gold : core, fade).fillRect(x, y, i % 3 ? 2 : 4, 4);
    }
  }
  return 1 - split * split;
}
