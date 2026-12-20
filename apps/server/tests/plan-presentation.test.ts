import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type Action,
  type Game,
} from "@umbral/core";
import { prototype } from "@umbral/content/prototype";
import { movementStepMs, animationTimings } from "@umbral/content";
import { battleSpeed, gameViewSchema } from "@umbral/protocol";
import { animationDuration } from "../src/application/animation-duration";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function act(game: Game, actor: string | null, action: Action) {
  return validateSave(
    JSON.parse(
      JSON.stringify(resolve(game, actor, action, prototype, () => 1, 10000)),
    ),
  );
}
function start() {
  let g = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g.tactical = true;
  for (const name of ["paladin", "mage"] as const)
    g = addPlayer(g, randomUUID(), name, name, prototype);
  return act(g, null, { type: "START" });
}
const advance = { type: "ADVANCE_PLAN" } as const;
function display(g: Game) {
  return gameViewSchema.parse(
    projectView(
      g,
      { campaignId: g.id, role: "DISPLAY", playerId: null, tokenHash: "test" },
      [],
      null,
    ),
  );
}
it("no proyecta trampas ni marcas antes de cerrar posiciones y reserva una sola caminata para todo el grupo", () => {
  const g = start();
  expect(display(g).dangerTiles).toEqual([]);
  const trap = g.plan!.traps.find((t) => t.x === 2 && t.y === 3)!;
  expect(trap).toBeDefined();
  const move = { type: "PLAN_MOVE", x: trap.x, y: trap.y } as const;
  const held = act(g, g.players[0].id, move);
  expect(held.players[0].hp).toBe(g.players[0].hp);
  expect(display(held).plan).not.toHaveProperty("traps");
  expect(display(held).plan!.sprung).toEqual([]);
  expect(animationDuration(g, held, move, g.players[0].id)).toBe(0);
  const last = { type: "PLAN_MOVE", x: 1, y: 4 } as const;
  const next = act(held, g.players[1].id, last);
  expect(next.players[0].hp).toBeLessThan(g.players[0].hp);
  expect(display(next).plan!.sprung).toEqual([trap]);
  expect(display(next).dangerTiles!.length).toBeGreaterThan(0);
  expect(animationDuration(held, next, last, g.players[1].id)).toBe(
    Math.ceil(movementStepMs / battleSpeed),
  );
});

it("la consagración reserva el clip acelerado solo cuando el servidor ejecuta la orden", () => {
  const g = start();
  const hero = g.players[0];
  hero.resource = prototype.resource.max;
  const attack = act(g, null, advance);
  const plan = {
    type: "PLAN_ATTACK",
    order: { kind: "paladin", ability: "special" },
  } as const;
  const held = act(attack, hero.id, plan);
  expect(animationDuration(attack, held, plan, hero.id)).toBe(0);
  const queued = act(held, null, advance);
  const cast = act(queued, null, advance);
  expect(animationDuration(queued, cast, advance, hero.id)).toBe(
    Math.ceil(animationTimings.paladin.special / battleSpeed),
  );
  expect(cast.players[0].consecratedBuff).toBeDefined();
  const next = act(cast, null, advance);
  expect(animationDuration(cast, next, advance, hero.id)).toBe(0);
});
