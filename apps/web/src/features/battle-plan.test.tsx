import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { BattlePlan } from "./battle-plan";
import { AssistPlan } from "./assist-plan";

function board(step: NonNullable<GameView["plan"]>["step"]) {
  return {
    id: "test",
    status: "ACTIVE",
    tactical: true,
    stage: 1,
    round: 1,
    dungeon: { room: 1, formation: 2 },
    turnRemainingMs: 20000,
    turnDeadlineAt: null,
    plan: {
      step,
      since: 4,
      moves: [{ playerId: "b", x: 2, y: 0 }],
      ready: [],
      options: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
      ],
      sprung: [],
      potionUsed: false,
    },
    players: [
      {
        id: "a",
        slot: 0,
        classId: "archer",
        name: "Ana",
        hp: 30,
        resource: 100,
        x: 0,
        y: 0,
        stats: { maxHp: 34, range: 3 },
      },
      { id: "b", slot: 1, classId: "warrior", name: "Ben", hp: 20, x: 0, y: 1 },
    ],
    enemies: [{ id: "foe", name: "Guardia", hp: 15, x: 2, y: 1, role: "tank" }],
    targets: { foe: { valid: true, chance: 52 } },
    map: { minX: 0, minY: 0, width: 3, height: 2, walls: [] },
    events: [],
  } as unknown as GameView;
}
function render(game: GameView) {
  const connection = { connected: true } as CampaignConnection;
  return renderToStaticMarkup(
    <BattlePlan
      game={game}
      player={game.players[0]}
      connection={connection}
      receivedAt={performance.now()}
      hidden={false}
      notice=""
      inventory={() => {}}
    />,
  );
}

describe("Control de combate simultáneo", () => {
  it("permite apoyar solo a los aliados habilitados y recuerda orden y pasos extra", () => {
    const game = board("attack");
    game.plan!.assistTargets = ["b"];
    expect(render(game)).toContain("Apoyar");
    const panel = () =>
      renderToStaticMarkup(
        <AssistPlan
          game={game}
          player={game.players[0]}
          disabled={false}
          send={() => {}}
          back={() => {}}
        />,
      );
    expect(panel()).toContain("Proteger");
    expect(panel()).toContain("Interceptar");
    expect(panel()).toContain("Impulsar");
    game.players[1].comboShield = 8;
    game.players[1].x = 1;
    expect(panel()).toContain("El escudo está completo");
    expect(panel()).toContain("Requiere una casilla contigua");
    game.plan!.assistTargets = [];
    expect(panel()).toContain("Sin alcance");
    game.plan!.order = { kind: "assist", mode: "intercept", targetId: "b" };
    game.plan!.ready = ["a"];
    expect(render(game)).toContain("Interceptar a Ben");
    const next = board("position");
    next.plan!.boosts = ["a"];
    expect(render(next)).toContain("Impulso aliado · Hasta 6 pasos");
  });
  it("distingue los espíritus aliados y conserva libre su casilla", () => {
    const game = board("position");
    const [player] = game.players;
    player.classId = "necromancer";
    player.passive = { kind: "necromancer", spirits: 1 };
    const spirit = {
      ...game.enemies[0],
      id: "corpse",
      x: 1,
      y: 0,
      hp: 0,
      bound: { sourceId: player.id, rounds: 2 },
    };
    game.enemies.push(spirit);
    const markup = render(game);
    expect(markup).toContain("Diezmo de almas");
    expect(markup).toContain("Espíritus aliados · 1");
    expect(markup).toContain(
      "B1 · Libre · Espíritu aliado de Guardia · 2 rondas",
    );
    expect(markup).toContain("field-spirit");
    expect(markup.match(/<button[^>]+class="plan-cell"/g)).toHaveLength(2);
    expect(markup).toContain("+25% daño recibido");
    spirit.bound.rounds = 0;
    player.passive.spirits = 0;
    const spent = render(game);
    expect(spent).not.toContain("field-spirit");
    expect(spent).toContain("Espíritus aliados · 0");
  });
  it("ofrece quedarse y sólo habilita casillas disponibles", () => {
    const game = board("position");
    const markup = render(game);
    expect(markup).toContain("Quedarme aquí");
    expect(markup).toContain("Destino de Ben");
    expect(markup.match(/<button[^>]+class="plan-cell"/g)).toHaveLength(2);
    expect(markup).not.toMatch(/aria-label="[^"]*trampa gastada/);
    game.plan!.sprung.push({ x: 1, y: 0 });
    expect(render(game)).toContain("B1 · Libre · trampa gastada");
  });
  it("muestra el ataque válido, la trampa propia y el auxilio de aliados caídos", () => {
    const game = board("attack");
    game.events = [
      {
        id: "test:4:0",
        kind: "TRAP",
        targetId: "a",
        amount: 17,
        text: "Trampa",
      },
    ];
    game.players[1].hp = 0;
    const markup = render(game);
    expect(markup).toContain("¡Trampa! −17 PV");
    expect(markup).toContain("Auxiliar a Ben");
    expect(markup).toContain("52%");
    expect(markup).toContain("Confirmar ataque");
    game.targets.foe.valid = false;
    expect(render(game)).toContain("Podés pasar");
  });
  it("desactiva la orden en pausa y conserva la recibida al volver a la mesa", () => {
    const game = board("attack");
    game.paused = true;
    expect(render(game)).toMatch(/class="plan-commit" disabled/);
    game.paused = false;
    game.plan!.ready.push("a");
    game.plan!.order = { kind: "pass" };
    expect(render(game)).toContain("Pasás esta ronda");
    expect(render(game)).not.toContain("plan-commit");
    game.plan!.step = "resolve";
    const markup = render(game);
    expect(markup).toContain("Se resuelven las órdenes");
    expect(markup).not.toContain("plan-commit");
  });
});
