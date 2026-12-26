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
    players: [{}, {}],
    enemies: [{ archetypeId, hp: 100, maxHp: 100 }],
    bossIntroUntil: 6000,
    serverNow: 500,
  } as unknown as GameView;
}
describe("Llegada del jefe", () => {
  it.each([
    ["veil", "Velo de ceniza", "a más de una casilla"],
    ["ruin", "Runa de ruina", "roba 8 PV"],
    ["fury", "Furia carmesí", "mínimo de 9"],
  ] as const)(
    "explica %s en la llegada, el medidor y el control",
    (variant, name, advice) => {
      const game = fight(3, "host");
      game.dungeon!.finale = true;
      game.dungeon!.variant = variant;
      expect(
        renderToStaticMarkup(
          <BossIntro
            game={game}
            preferences={{ reducedMotion: true } as Preferences}
          />,
        ),
      ).toContain(name);
      const meter = () =>
        renderToStaticMarkup(<BossHealth game={game} announce />);
      expect(meter()).toContain(name);
      expect(meter()).toContain(variant === "ruin" ? "7 de daño" : "4 de daño");
      game.enemies[0].hp = 50;
      expect(meter()).toContain(variant === "ruin" ? "8 de daño" : "5 de daño");
      expect(
        renderToStaticMarkup(<Tactics game={game} player={game.players[0]} />),
      ).toContain(advice);
    },
  );
  it("solo muestra la ayuda de entrada en el patio Normal con el ajuste nuevo", () => {
    const game = fight(1, "goblin");
    game.dungeon!.room = 1;
    const tactics = () =>
      renderToStaticMarkup(<Tactics game={game} player={game.players[0]} />);
    expect(tactics()).not.toContain("−2 al daño");
    game.dungeon!.balance = 2;
    expect(tactics()).toContain("−2 al daño");
    game.dungeon!.challenge = "dificil";
    expect(tactics()).not.toContain("−2 al daño");
  });
  it("explica el ajuste de la sala y distingue guardados previos", () => {
    const game = fight(1, "final-boss");
    const tactics = () =>
      renderToStaticMarkup(<Tactics game={game} player={game.players[0]} />);
    expect(tactics()).toContain("Con dos viajeros");
    game.players.push(game.players[0]);
    expect(tactics()).toContain("dificultad original");
    game.dungeon!.difficulty = {
      players: 3,
      enemyHpPercent: 130,
      bossHpPercent: 140,
      enemyAttack: 0,
      bossAttack: 1,
    };
    expect(tactics()).toContain("Dificultad para 3 viajeros");
    expect(tactics()).toContain("+30%");
    expect(tactics()).toContain("+40%");
    expect(tactics()).toContain("Base</td>");
    expect(tactics()).not.toContain("Formación enemiga");
    game.dungeon!.formation = 2;
    expect(tactics()).toContain("Formación enemiga");
    expect(tactics()).toContain("Tropa ligera");
    expect(tactics()).toContain("El apoyo no se acumula");
  });
  it.each([
    [1, "final-boss", "Rey de los Goblins", "Quebranto"],
    [2, "selene", "Selene", "Marea sombría"],
    [3, "varkhul", "Varkhul", "Ceniza voraz"],
    [3, "host", "El Anfitrión", "Deuda de sangre"],
  ] as const)(
    "nivel %i muestra el diálogo, respeta el tiempo y señala la segunda fase",
    (stage, id, name, phase) => {
      const game = fight(stage, id);
      if (id === "host") game.dungeon!.finale = true;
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
  it("reserva la revelación para el epílogo y explica la alternancia de colores", () => {
    const game = fight(3, "host");
    const tactics = () =>
      renderToStaticMarkup(<Tactics game={game} player={game.players[0]} />);
    expect(tactics()).not.toContain("Anfitrión");
    game.dungeon!.finale = true;
    game.dungeon!.challenge = "hardcore";
    game.round = 1;
    expect(tactics()).toContain("mismo color");
    expect(tactics()).toContain("roba 5 PV");
    expect(tactics()).toContain("toda la compañía pierde");
    game.round = 2;
    expect(tactics()).toContain("Casillas del color opuesto");
    expect(tactics()).toContain("cuatro pasos");
  });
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
