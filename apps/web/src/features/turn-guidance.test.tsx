import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { EnemyView, GameView, PlayerView } from "@umbral/protocol";
import { turnAdvice, WatchPanel, TurnClock } from "./turn-guidance";

const hero = {
  id: "a",
  name: "Ada",
  slot: 0,
  classId: "archer",
  hp: 30,
  x: 1,
  y: 1,
  stats: { range: 3 },
} as PlayerView;
const druid = {
  ...hero,
  name: "Luz",
  slot: 2,
  classId: "druid",
  id: "c",
} as PlayerView;
const down = {
  ...hero,
  slot: 1,
  id: "b",
  classId: "mage",
  hp: 0,
} as PlayerView;
const enemy = { id: "e", x: 4, y: 3 } as EnemyView;
const game = {
  targets: { e: { valid: false } },
  players: [hero, druid],
  dungeon: { room: 1 },
  activePlayerId: hero.id,
  turnDeadlineAt: 46000,
  serverNow: 1000,
} as unknown as GameView;
const ready = {
  roll: false,
  move: true,
  attack: false,
  damage: false,
  danger: false,
  waiting: false,
  busy: false,
};

describe("Guía del control de combate", () => {
  it("distingue alcance de línea de tiro respetando la validez de la mesa", () => {
    expect(turnAdvice(game, hero, "basic", enemy, ready)).toBe(
      "Acercate 2 casillas",
    );
    expect(turnAdvice(game, hero, "basic", { ...enemy, x: 2 }, ready)).toBe(
      "Sin línea de tiro",
    );
    expect(
      turnAdvice(game, hero, "basic", enemy, { ...ready, roll: true }),
    ).toBe("Tirá para moverte");
    expect(
      turnAdvice(game, hero, "basic", enemy, { ...ready, attack: true }),
    ).toBe("Atacá al objetivo");
  });
  it("avisa peligro o auxilio antes de sugerir un ataque y prioriza el esquive", () => {
    const rescue = { ...game, players: [hero, { ...down, y: 2 }, druid] };
    const danger = { ...ready, danger: true, attack: true };
    expect(
      turnAdvice(rescue, hero, "basic", enemy, { ...ready, attack: true }),
    ).toContain("auxiliar");
    expect(turnAdvice(rescue, hero, "basic", enemy, danger)).toContain(
      "peligro",
    );
    const wheel = { kind: "dodge", playerId: hero.id } as NonNullable<
      GameView["wheel"]
    >;
    expect(
      turnAdvice({ ...rescue, wheel }, hero, "basic", enemy, {
        ...danger,
        waiting: true,
      }),
    ).toBe("¡Esquivá!");
  });
  it("en espera salta los aliados caídos y conserva la ayuda del combo", () => {
    const watch = (activePlayerId: string) =>
      renderToStaticMarkup(
        <WatchPanel
          game={{ ...game, activePlayerId, players: [hero, down, druid] }}
          player={druid}
        />,
      );
    expect(watch(hero.id)).toContain("¡Seguís vos!");
    expect(watch(hero.id)).toContain("Flecha de zarzas");
    expect(watch(druid.id)).toContain("Sigue la fase enemiga");
  });
  it("considera el tiempo ya transcurrido al abrir la ficha", () => {
    const html = renderToStaticMarkup(
      <TurnClock game={game} receivedAt={performance.now() - 41000} />,
    );
    expect(html).toContain('data-urgent="true"');
    expect(html).toContain("00:04");
  });
});
