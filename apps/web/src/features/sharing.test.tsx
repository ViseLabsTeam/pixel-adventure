import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { Sharing } from "./sharing";

const players = ["warrior", "mage", "paladin"].map((classId, slot) => ({
  classId,
  slot,
  name: "Sol",
  id: String(slot),
})) as GameView["players"];
const event = {
  id: "receipt",
  kind: "COIN_TRANSFER",
  text: "Sol (J1) entregó 3 monedas a Sol (J2).",
  actorId: "0",
  targetId: "1",
  amount: 3,
};

function screen(
  slot: number,
  events: GameView["events"],
  ready: string[] = [],
) {
  const game = { players, events, dungeon: { ready }, revision: 9 } as GameView;
  return renderToStaticMarkup(
    <Sharing
      game={game}
      player={players[slot]}
      command={() => {}}
      disabled={false}
    />,
  );
}

it("identifica al destinatario por asiento y excluye al emisor y a los listos", () => {
  const view = screen(0, [], ["2"]);
  expect(view).toContain("J2 · Sol");
  expect(view).not.toMatch(/J1 · Sol|J3 · Sol/);
  expect(view).toContain("Revisar entrega");
  expect(view).not.toContain("Confirmar entrega");
  expect(screen(0, [], ["1", "2"])).toContain("Los demás ya están listos");
});

it("muestra el recibo solo a los participantes durante ese descanso", () => {
  expect(screen(0, [event])).toContain(event.text);
  expect(screen(1, [event])).toContain(event.text);
  expect(screen(2, [event])).not.toContain(event.text);
  for (const kind of ["WAVE_CLEARED", "TREASURE"]) {
    expect(screen(1, [event, { id: "new", text: "", kind }])).not.toContain(
      event.text,
    );
  }
});
