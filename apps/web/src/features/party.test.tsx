import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView, Session } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { readPreferences } from "../ui/shared";
import { travelerName, turnSeconds } from "../ui/party";
import { PassiveGuide } from "./passive-guide";
import { StatusGuide } from "./status-guide";
import { Lobby } from "./lobby";
import { TreasureScene, TreasureProgress } from "./treasure-scene";

function company(count: number) {
  const players = ["mage", "paladin", "warrior", "archer", "mage", "archer"]
    .slice(0, count)
    .map((classId, slot) => ({ id: String(slot), classId, slot, name: "Sol" }));
  return {
    stage: 1,
    mode: "LOCAL",
    players,
    onlinePlayerIds: players.map((p) => p.id),
    dungeon: { room: 1, claimed: ["4"], ready: ["4"] },
    items: { "4:treasure:1:1": { name: "Vara de luz" } },
  } as unknown as GameView;
}
describe("Compañías de hasta seis viajeros", () => {
  it.each([2, 4, 5, 6])("ofrece seis lugares con %i viajeros", (count) => {
    const game = company(count);
    const html = renderToStaticMarkup(
      <Lobby
        connection={{ game, connected: true } as CampaignConnection}
        session={{ role: "COORDINATOR" } as Session}
        recoveryCode={null}
      />,
    );
    expect(html).toContain(count + " / 6 viajeros");
    expect(html.match(/class="slot-number"/g)).toHaveLength(6);
    expect(html).not.toContain('disabled=""');
    expect(travelerName(game.players[0], count)).toBe(
      count > 4 ? "J1 · Sol" : "Sol",
    );
  });
  it("distingue las pasivas, los talentos y los cofres de las dos clases de apoyo", () => {
    const game = company(6);
    Object.assign(game.players[4], {
      classId: "druid",
      hp: 21,
      stats: { maxHp: 30 },
      resource: 280,
      passive: { kind: "druid", targetId: "5" },
    });
    Object.assign(game.players[5], {
      classId: "bard",
      hp: 18,
      stats: { maxHp: 20 },
      resource: 300,
      passive: { kind: "bard", targetId: "4" },
    });
    const html = renderToStaticMarkup(
      <>
        <Lobby
          connection={{ game, connected: true } as CampaignConnection}
          session={{ role: "COORDINATOR" } as Session}
          recoveryCode={null}
        />
        <TreasureScene game={game} preferences={readPreferences()} />
        {game.players.slice(4).map((player) => (
          <div key={player.id}>
            <PassiveGuide player={player} players={game.players} enemies={[]} />
            <StatusGuide player={player} enemies={[]} />
          </div>
        ))}
      </>,
    );
    expect(html).toContain("J6 · Sol · +2 PV");
    expect(html).toContain("J5 · Sol · +20 de recurso");
    expect(html).toContain("Raíces ancestrales");
    expect(html).toContain("Acorde de trueno");
    expect(html).toContain("Primavera");
    expect(html).toContain("Bis");
    expect(html.match(/class="vault-pedestal"/g)).toHaveLength(6);
  });
  it("espera al sexto viajero si pierde la conexión", () => {
    const game = company(6);
    game.onlinePlayerIds.pop();
    const html = renderToStaticMarkup(
      <Lobby
        connection={{ game, connected: true } as CampaignConnection}
        session={{ role: "COORDINATOR" } as Session}
        recoveryCode={null}
      />,
    );
    expect(html).toContain('disabled="">Comenzar la aventura');
  });
  it("distingue cada cofre y el listo del quinto jugador aunque coincidan nombres y clases", () => {
    const game = company(6);
    const html = renderToStaticMarkup(
      <>
        <TreasureScene game={game} preferences={readPreferences()} />
        <TreasureProgress game={game} />
      </>,
    );
    expect(html.match(/class="vault-pedestal"/g)).toHaveLength(6);
    expect(html).toContain("J1 · Sol</strong><span>Cofre cerrado");
    expect(html).toContain("J5 · Sol</strong><span>Vara de luz");
    expect(html).toContain("1/6 listos");
  });
  it("cuenta desde la hora del servidor y mantiene el tiempo en pausa", () => {
    const clock = {
      serverNow: 12000,
      turnDeadlineAt: 57000,
      turnRemainingMs: 45000,
    };
    expect(turnSeconds(clock)).toBe(45);
    expect(turnSeconds(clock, 1500)).toBe(44);
    expect(turnSeconds(clock, 48000)).toBe(0);
    expect(
      turnSeconds(
        { ...clock, turnDeadlineAt: null, turnRemainingMs: 38000 },
        9000,
      ),
    ).toBe(38);
  });
});
