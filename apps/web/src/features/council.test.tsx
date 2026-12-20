import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { ItemView, PlayerView } from "@umbral/protocol";
import { Council, type CouncilView } from "./council";
import { GearDetails } from "./gear-info";

it("muestra el recuento en la mesa y los botones solo a quien aún puede votar", () => {
  const game: CouncilView = {
    players: [{ id: "one" }, { id: "two" }],
    roadStop: {
      kind: "altar",
      deals: [],
      council: { kind: "wager", votes: [{ playerId: "one", accept: true }] },
    },
  };
  const screen = (playerId?: string) =>
    renderToStaticMarkup(
      <Council
        game={game}
        playerId={playerId}
        vote={playerId ? () => {} : undefined}
      />,
    );
  expect(screen()).toContain("1/2 votos");
  expect(screen()).not.toContain("<button");
  expect(screen("one")).toContain("Votaste a favor");
  expect(screen("one")).not.toContain("<button");
  expect(screen("two")).toContain("Votar en contra");
  game.tactical = true;
  expect(screen("two")).toContain("perder hasta 3 monedas y 100 de recurso");
  const c = game.roadStop!.council!;
  c.votes.push({ playerId: "two", accept: true });
  c.result = "won";
  expect(screen()).toContain("¡Ganaron!");
  expect(screen("two")).not.toContain("<button");
  delete game.roadStop!.council;
  expect(screen()).toBe("");
});

it("el inventario cuenta los seis espacios y distingue poder y costo de la maldición", () => {
  const slots = [
    "weapon",
    "helmet",
    "chest",
    "boots",
    "gloves",
    "pants",
  ] as const;
  const equipment = Object.fromEntries(
    slots.map((s) => [s, s]),
  ) as PlayerView["equipment"];
  const bonus = { stat: "defense", value: 1 };
  const items = Object.fromEntries(
    slots.map((slot) => [
      slot,
      {
        slot,
        id: slot,
        gear: {
          set: { id: "warrior", name: "Forja", two: bonus, four: bonus },
          affix: { stat: "dodge", value: 2 },
          rarity: "legendary",
          cursed: true,
        },
      },
    ]),
  ) as Record<string, ItemView>;
  const html = renderToStaticMarkup(
    <GearDetails item={items.weapon} equipment={equipment} items={items} />,
  );
  expect(html).toContain("6/6 equipadas");
  expect(html).toContain("Legendaria maldita");
  expect(html).toContain("Sed de luna");
  expect(html).toContain("−2 de armadura");
});
