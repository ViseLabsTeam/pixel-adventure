import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, PlayerView } from "@umbral/protocol";
import { newEngravings, smithStrikes } from "./smith-feedback";
import { RoadStop } from "./road-stop";

function visit(revision: number) {
  return {
    id: "campaign",
    stage: 1,
    revision,
    dungeon: { room: 1, treasure: true },
    roadStop: { kind: "smith", deals: [] },
    items: { flute: { id: "flute", name: "Flauta" } },
  } as unknown as GameView;
}
const weapon = { playerId: "a", choice: "weapon", result: "Flauta" } as const;
const chest = { playerId: "b", choice: "chest", result: "Coraza" } as const;
const offers = (game: GameView, coins: number, rune?: string) =>
  renderToStaticMarkup(
    <RoadStop
      game={game}
      player={
        {
          id: "a",
          equipment: { weapon: "flute" },
          inventory: [null],
          potions: [null],
          coins,
          rune,
        } as PlayerView
      }
      disabled={false}
      choose={() => {}}
    />,
  );

describe("herrero", () => {
  it("presenta tres golpes por mejora nueva aunque lleguen juntas las de varios héroes", () => {
    const previous = visit(8),
      game = visit(10);
    game.roadStop!.deals.push(weapon, chest);
    expect(newEngravings(previous, game)).toEqual([weapon, chest]);
    previous.roadStop!.deals.push(weapon);
    expect(newEngravings(previous, game)).toEqual([chest]);
    expect(smithStrikes).toHaveLength(3);
    expect(smithStrikes[0]).toBeLessThan(smithStrikes[1]);
    expect(smithStrikes[1]).toBeLessThan(smithStrikes[2]);
  });
  it("no reproduce compras, reconexiones ni mejoras de otra sala o campaña", () => {
    const previous = visit(8),
      game = visit(9);
    game.roadStop!.deals.push(weapon);
    expect(newEngravings(undefined, game)).toEqual([]);
    expect(newEngravings(game, game)).toEqual([]);
    expect(newEngravings({ ...previous, id: "other" }, game)).toEqual([]);
    expect(newEngravings({ ...previous, stage: 2 }, game)).toEqual([]);
    expect(
      newEngravings(
        { ...previous, dungeon: { ...previous.dungeon!, room: 2 } },
        game,
      ),
    ).toEqual([]);
    game.roadStop = {
      kind: "merchant",
      deals: [{ ...weapon, choice: "potion" }],
    };
    expect(newEngravings(previous, game)).toEqual([]);
  });
  it("explica las opciones bloqueadas por saldo, runa previa o pieza ausente", () => {
    const game = visit(1);
    const full = offers(game, 1);
    expect(full).toContain("Flauta");
    expect(full).toContain("Sin equipar");
    expect(full.match(/disabled=/g)).toHaveLength(1);
    const poor = offers(game, 0);
    expect(poor).toContain("Falta 1 moneda");
    expect(poor.match(/disabled=/g)).toHaveLength(2);
    expect(offers(game, 1, "flute")).toContain("Runa grabada");
    game.roadStop!.kind = "merchant";
    expect(offers(game, 1).match(/disabled=/g)).toHaveLength(1);
    expect(offers(game, 2)).not.toContain("disabled=");
  });
});
