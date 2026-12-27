import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { GameView, PlayerView } from "@umbral/protocol";
import { RoadStop } from "./road-stop";

function render(kind: "alchemist" | "raven", coins: number, resource: number) {
  const game = {
    tactical: true,
    roadStop: { kind, deals: [] },
  } as unknown as GameView;
  const player = { id: "one", coins, resource } as PlayerView;
  return renderToStaticMarkup(
    <RoadStop game={game} player={player} disabled={false} choose={() => {}} />,
  );
}

it("muestra costo, alternativas y saldo del alquimista antes de elegir", () => {
  const html = render("alchemist", 0, 115);
  expect(html).toContain("Alquimista lunar");
  expect(html).toContain("100 de recurso");
  expect(html).toContain("+2 de daño");
  expect(html).toContain("+2 de armadura y resistencia mágica");
  expect(html).toContain("Quedan 15");
  const blocked = render("alchemist", 50, 75);
  expect(blocked).toContain("Faltan 25 de recurso");
  expect(blocked.match(/disabled=""/g)).toHaveLength(2);
});

it("muestra los dos saldos de la apuesta y bloquea solo la opción que excede el tope", () => {
  const html = render("raven", 48, 0);
  expect(html).toContain("Cuervo de la fortuna");
  expect(html).toContain("+2 de esquive");
  expect(html).toContain("Saldo · 50 o 47");
  const full = render("raven", 49, 0);
  expect(full).toContain("Monedero sin espacio");
  expect(full.match(/disabled=""/g)).toHaveLength(1);
  expect(render("raven", 0, 0).match(/disabled=""/g)).toHaveLength(2);
});
