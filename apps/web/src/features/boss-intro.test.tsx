import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { BossIntro, BossHealth, Tactics, inDanger } from "./boss-intro";

function fight(stage: number, archetypeId: string) {
  return {
    status: "ACTIVE",
    stage,
    dungeon: { room: 3, treasure: false },
    enemies: [{ archetypeId, hp: 100, maxHp: 100 }],
    bossIntroUntil: 6000,
    serverNow: 500,
  } as unknown as GameView;
}
describe("Llegada del jefe", () => {
  it.each([
    [1, "final-boss", "Rey de los Goblins", "Quebranto"],
    [2, "selene", "Selene", "Marea sombría"],
    [3, "varkhul", "Varkhul", "Ceniza voraz"],
  ] as const)(
    "nivel %i muestra el diálogo, respeta el tiempo y señala la segunda fase",
    (stage, id, name, phase) => {
      const game = fight(stage, id);
      const intro = () =>
        renderToStaticMarkup(
          <BossIntro
            game={game}
            preferences={{ reducedMotion: true } as Preferences}
          />,
        );
      expect(intro()).toContain(name);
      expect(intro()).toContain('data-still="true"');
      game.serverNow = 6000;
      expect(intro()).toBe("");
      const meter = () => renderToStaticMarkup(<BossHealth game={game} />);
      expect(meter()).not.toContain(phase);
      game.enemies[0].hp = 50;
      expect(meter()).toContain(phase);
      expect(meter()).toContain('aria-valuenow="50"');
      game.dungeon!.treasure = true;
      expect(meter()).toBe("");
    },
  );
  it("avisa sólo si el héroe está vivo y ocupa una marca confirmada", () => {
    const game = fight(1, "final-boss");
    const player = { x: 4, y: 3, hp: 5 } as PlayerView;
    expect(inDanger(game, player)).toBe(false);
    game.dangerTiles = [{ x: 4, y: 3 }];
    expect(
      renderToStaticMarkup(<Tactics game={game} player={player} />),
    ).toContain("Tu casilla está en peligro");
    expect(inDanger(game, { ...player, y: 5 })).toBe(false);
    expect(inDanger(game, { ...player, hp: 0 })).toBe(false);
  });
});
