import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableAbyss,
  enableDungeon,
  resolve,
  type Game,
  type Action,
} from "@umbral/core";
import { commandSchema, gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function reload(g: Game) {
  return validateSave(JSON.parse(JSON.stringify(g)));
}
function step(g: Game, actor: string | null, action: Action) {
  return reload(resolve(g, actor, action, prototype, () => 1, 1000));
}
function view(g: Game, playerId: string | null) {
  return gameViewSchema.parse(
    projectView(
      g,
      {
        campaignId: g.id,
        playerId,
        role: playerId ? "PLAYER" : "DISPLAY",
        tokenHash: "test",
      },
      [],
      null,
    ),
  );
}

it.each([false, true])(
  "recupera órdenes de apoyo privadas y efectos públicos · Abismo %s",
  (abyss) => {
    let g = createGame(randomUUID(), "ABC234", prototype);
    enableDungeon(g, prototype, 1);
    g.tactical = true;
    if (abyss) enableAbyss(g);
    const actor = randomUUID(),
      target = randomUUID();
    g = addPlayer(g, actor, "Ana", "archer", prototype);
    g = addPlayer(g, target, "Beto", "mage", prototype);
    g = step(g, null, { type: "START" });
    const advance = { type: "ADVANCE_PLAN" } as const;
    g = step(step(g, target, { type: "PLAN_MOVE", x: 1, y: 4 }), null, advance);
    expect(view(g, actor).plan?.assistTargets).toEqual([target]);
    const pass = { type: "PLAN_ATTACK", order: { kind: "pass" } } as const;
    for (const mode of ["guard", "intercept", "boost"] as const) {
      const order = { kind: "assist", mode, targetId: target } as const;
      const action = { type: "PLAN_ATTACK", order } as const;
      const cmd = {
        action,
        commandId: randomUUID(),
        expectedRevision: g.revision,
      };
      expect(commandSchema.parse(cmd)).toEqual(cmd);
      for (const extra of [
        { mode: "unknown" },
        { amount: 99 },
        { actorId: actor },
      ])
        expect(
          commandSchema.safeParse({
            ...cmd,
            action: { ...action, order: { ...order, ...extra } },
          }).success,
        ).toBe(false);
      const saved = step(g, actor, action);
      expect(view(saved, actor).plan?.order).toEqual(order);
      for (const id of [target, null]) {
        expect(view(saved, id).plan?.order).toBeUndefined();
        expect(
          view(saved, id).events.some((e) => e.kind.startsWith("ASSIST_")),
        ).toBe(false);
      }
      const ready = step(saved, target, pass);
      const premature = structuredClone(ready);
      if (mode === "intercept") {
        premature.plan!.interceptors = [actor];
        expect(() => reload(premature)).toThrow();
      } else if (mode === "boost") {
        premature.plan!.boosts = [target];
        expect(() => reload(premature)).toThrow();
      }
      const applied = step(ready, null, advance);
      const display = view(applied, null);
      expect(
        display.events.filter((e) => e.kind.startsWith("ASSIST_")),
      ).toMatchObject([{ actorId: actor, targetId: target }]);
      if (mode === "guard") expect(display.players[1].comboShield).toBe(8);
      if (mode === "boost") expect(display.plan?.boosts).toEqual([target]);
      if (mode === "intercept")
        expect(applied.plan?.interceptors).toEqual([actor]);
      const altered = structuredClone(applied);
      altered.plan!.interceptors = [target];
      expect(() => reload(altered)).toThrow();
      altered.plan!.interceptors = [actor, actor];
      expect(() => reload(altered)).toThrow();
      delete altered.plan!.interceptors;
      altered.plan!.boosts = [actor];
      expect(() => reload(altered)).toThrow();
      delete altered.plan!.boosts;
      altered.plan!.orders[0].order = { ...order, targetId: actor };
      expect(() => reload(altered)).toThrow();
    }
  },
);
