import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { describeDamage } from "./table-dice-spotlight";

type Event = GameView["events"][number];
function event(
  index: number,
  kind: string,
  targetId: string,
  actorId = "mage",
  revision = 7,
): Event {
  return {
    id: `game:${revision}:${index}:${kind}`,
    text: kind,
    kind,
    actorId,
    targetId,
  };
}

describe("resultado del D6 en la mesa", () => {
  const roll = { ...event(1, "ATTACK_D6", "a"), amount: 42 };
  it("muestra el total confirmado y cuenta una vez cada enemigo alcanzado", () => {
    const events = [
      roll,
      event(2, "ATTACK", "a"),
      event(3, "REACTION", "b"),
      event(4, "ATTACK", "b"),
      event(5, "STATUS_DAMAGE", "c"),
      event(6, "ATTACK", "a"),
    ];
    expect(describeDamage({ id: "game", events }, roll, "Goblin")).toBe(
      "42 de daño total · 2 enemigos",
    );
  });

  it("conserva el nombre para un solo objetivo, sin mezclar otros actores, tiradas o revisiones", () => {
    const events = [
      event(0, "ATTACK", "x"),
      roll,
      { ...event(2, "ATTACK", "a"), hits: [14, 14, 14] },
      event(3, "ATTACK", "y", "warrior"),
      event(4, "ATTACK", "z", "mage", 70),
      event(5, "ATTACK_D6", "other"),
      event(6, "ATTACK", "other"),
    ];
    expect(describeDamage({ id: "game", events }, roll, "Goblin")).toBe(
      "42 de daño a Goblin",
    );
  });
});
