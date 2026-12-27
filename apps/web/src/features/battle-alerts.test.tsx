import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PlanNotice, TableNotice } from "./battle-alerts";

type Board = Parameters<typeof PlanNotice>[0]["game"];
function view(step: "position" | "attack" = "position"): Board {
  return {
    status: "ACTIVE",
    paused: false,
    storageError: false,
    animationPending: false,
    serverNow: 100_000,
    turnDeadlineAt: 120_000,
    plan: { step, ready: [] },
    players: [
      { id: "a", name: "Ana", slot: 0, hp: 10, x: 1, y: 3 },
      { id: "b", name: "Bruno", slot: 1, hp: 10, x: 1, y: 4 },
    ],
    enemies: [{ id: "foe", hp: 8, x: 2, y: 3 }],
    onlinePlayerIds: ["a", "b"],
    targets: { foe: { valid: true, chance: 30 } },
  };
}

function phone(game: Board, elapsed = 0, disabled = false) {
  return renderToStaticMarkup(
    <PlanNotice
      game={game}
      player={game.players[0]}
      receivedAt={performance.now() - elapsed}
      disabled={disabled}
    />,
  );
}
function table(game: Board, secondsLeft = 10) {
  return renderToStaticMarkup(
    <TableNotice game={game} secondsLeft={secondsLeft} />,
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("avisa una vez en los últimos cinco segundos y retira el aviso al vencer o confirmar", () => {
  const game = view();
  expect(phone(game, 14999)).toBe("");
  const urgent = phone(game, 15000);
  expect(urgent).toContain("Confirmá o te quedás en B4");
  expect(urgent).toContain('role="status"');
  expect(phone(game, 19999)).toBe(urgent);
  expect(phone(game, 20000)).toBe("");
  expect(phone(game, 15000, true)).toBe("");
  game.plan!.ready.push("a");
  expect(phone(game, 15000)).toBe("");
  expect(table(game, 5)).toContain("Falta confirmar · J2 Bruno");
  expect(table(game, 1)).not.toContain("Ana");
  game.plan!.ready.push("b");
  expect(table(game, 5)).toBe("");
});

it("al volver usa el plazo del servidor y distingue entre el básico y el pase", () => {
  const game = view("attack");
  game.serverNow = 116_500;
  expect(phone(game)).toContain("Confirmá o hacés un básico");
  game.targets.foe.valid = false;
  expect(phone(game)).toContain("Confirmá o pasás sin atacar");
  game.targets.foe.valid = true;
  game.enemies[0].hp = 0;
  expect(phone(game)).toContain("Confirmá o pasás sin atacar");
  expect(phone(game, 3500)).toBe("");
  expect(table(game, 0)).toBe("");
});

it("prioriza el plazo sobre el área pública, el auxilio y los golpes fuertes previstos", () => {
  const game = view("attack");
  game.field = {
    threats: [
      {
        kind: "strong",
        targetId: "a",
        enemyId: "foe",
        facing: "W",
        end: { x: 2, y: 3 },
      },
    ],
  };
  expect(phone(game)).toContain("Posible golpe fuerte · Rival en C4");
  game.players[1].hp = 0;
  expect(phone(game)).toContain("J2 cayó en B5 · Revisá el auxilio");
  game.dangerTiles = [{ x: 1, y: 3 }];
  expect(phone(game)).toContain("Ataque de área en B4");
  expect(phone(game)).not.toContain("auxilio");
  expect(table(game)).toContain("Ataque de área · J1 Ana");
  expect(phone(game, 15000)).toContain("Confirmá o hacés un básico");
  expect(table(game, 5)).toContain("Falta confirmar · J1 Ana");
  game.plan!.step = "position";
  expect(phone(game)).toContain("Quedate cerca");
  expect(table(game)).toBe("");
  game.players[1].x++;
  game.field.threats[0].kind = "move";
  expect(phone(game)).toBe("");
});

it("en ataque respeta la lista de auxilios legales, incluso si está vacía", () => {
  const game = view("attack");
  game.players[1].hp = 0;
  game.plan!.reviveTargets = [];
  expect(phone(game)).toBe("");
  game.plan!.reviveTargets.push("b");
  expect(phone(game)).toContain("J2 cayó en B5 · Revisá el auxilio");
  expect(table(game)).toBe("");
});

it("solo menciona desconectados pendientes, sin publicar órdenes ni datos privados", () => {
  const game = view("attack");
  game.onlinePlayerIds = ["a"];
  Object.assign(game.plan!, { order: { kind: "assist", targetId: "private" } });
  expect(table(game, 4)).toContain("Sin conexión · J2 Bruno");
  expect(table(game, 4)).not.toMatch(/assist|private|Ana/);
  game.plan!.ready.push("b");
  expect(table(game)).toBe("");
  game.plan!.ready = [];
  game.players[1].hp = 0;
  expect(table(game)).toBe("");
  game.players[1].hp = 10;
  game.players[1].crossed = true;
  expect(table(game)).toBe("");
  game.players[0].hp = 0;
  expect(phone(game, 17000)).toBe("");
});

it("se silencia fuera de la elección y durante pausa, ruletas, animaciones y fallos de guardado", () => {
  const changes: Partial<Board>[] = [
    { status: "WON" },
    { paused: true },
    { turnDeadlineAt: null },
    { storageError: true },
    { animationPending: true },
    { plan: undefined },
    { plan: { step: "resolve", ready: [] } },
    {
      wheel: {
        kind: "dodge",
        playerId: "a",
        enemyId: "foe",
        ability: "basic",
        chance: 24,
        periodMs: 1200,
        offset: 0,
        startsAt: 115_000,
        endsAt: 120_000,
      },
    },
  ];
  for (const change of changes) {
    const game = { ...view(), ...change };
    expect(table(game, 5)).toBe("");
    expect(phone(game, 16000)).toBe("");
  }
});
