import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import type { GameView, PlayerView } from "@umbral/protocol";
import { Rescue } from "./rescue";
import { combatNotice } from "./combat-notice";

function control(dx: number, dy: number, used = false) {
  const player = { id: "one", name: "Ada", hp: 12, x: 3, y: 3 } as PlayerView;
  const other = {
    id: "two",
    name: "Teo",
    hp: 0,
    x: 3 + dx,
    y: 3 + dy,
    classId: "bard",
    stats: { maxHp: 41 },
  } as PlayerView;
  const game = {
    players: [player, other],
    activePlayerId: player.id,
    actionUsed: used,
  } as GameView;
  return renderToStaticMarkup(
    <Rescue game={game} player={player} enabled={!used} revive={() => {}} />,
  );
}
describe("Auxilio desde el control", () => {
  it.each([
    [0, 0],
    [0, -1],
    [1, 0],
  ])("ofrece la acción al alcance (%i, %i)", (x, y) => {
    const html = control(x, y);
    expect(html).toContain("Auxiliar");
    expect(html).toContain("+13 PV");
    expect(html).not.toContain('disabled=""');
  });
  it("explica el límite de distancia o de acción", () => {
    expect(control(1, 1)).toContain("Acercate");
    expect(control(1, 1)).toContain('disabled=""');
    expect(control(0, 1, true)).toContain("Ya usaste tu acción");
    expect(control(0, 1, true)).toContain('disabled=""');
  });
  it("da aviso a ambos jugadores solo en la revisión confirmada", () => {
    const game = {
      id: "game",
      revision: 4,
      events: [
        {
          id: "game:4:0:REVIVE",
          kind: "REVIVE",
          text: "Rescate",
          actorId: "one",
          targetId: "two",
          amount: 13,
        },
      ],
    };
    expect(combatNotice(game, "one")).toContain("Aliado en pie");
    expect(combatNotice(game, "two")).toContain("¡Volviste!");
    expect(combatNotice({ ...game, revision: 5 }, "two")).toBe("");
  });
});
