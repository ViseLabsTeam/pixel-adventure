import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { GameView, EnemyView, PlayerView } from "@umbral/protocol";
import { combatBadges } from "../ui/combat-effects";
import { passiveImpacts } from "../board/passive-impacts";
import { ComboHint, comboResult } from "./elite-combos";

it("comparte insignias en tablero y control, y oculta las del caído", () => {
  const enemy = { hp: 2, elite: "explosive" } as EnemyView;
  const player = { hp: 5, classId: "warrior", comboShield: 4 } as PlayerView;
  expect(combatBadges(enemy)[0].description).toContain("Explosivo");
  expect(combatBadges({ ...enemy, hp: 0 })).toHaveLength(0);
  expect(combatBadges(player)[0].value).toBe("4");
  const game = {
    dungeon: { room: 1 },
    players: [player, { hp: 4, classId: "mage" }],
  } as GameView;
  const html = renderToStaticMarkup(
    <ComboHint game={game} player={player} enemy={enemy} />,
  );
  expect(html).toContain("Explosión de hielo");
  expect(html).toContain("Explosivo");
  game.players[1].hp = 0;
  expect(renderToStaticMarkup(<ComboHint game={game} player={player} />)).toBe(
    "",
  );
});

it.each(["COMBO_ICE", "COMBO_PIERCE", "COMBO_EMBERS", "COMBO_JUDGMENT"])(
  "asocia %s al golpe original una única vez",
  (kind) => {
    const hit = {
      id: "hit",
      kind: "ATTACK",
      actorId: "hero",
      targetId: "goblin",
      text: "",
    };
    const cue = { ...hit, id: "combo", kind };
    const splash = {
      ...hit,
      id: "extra",
      kind: "STATUS_DAMAGE",
      amount: 6,
      targetId: "guard",
    };
    const burn = { ...splash, id: "other", actorId: "other" };
    const result = passiveImpacts([hit, cue, splash, burn]);
    expect(comboResult([hit, cue, splash, burn], 1)).toBe("+6 de daño extra");
    expect(comboResult([cue, hit, splash], 0)).toBe("Sin blancos extra");
    expect(comboResult([{ ...cue, kind: "COMBO_MELODY", amount: 8 }], 0)).toBe(
      "+8 de escudo",
    );
    expect(result.byAttack.get(hit.id)?.extra).toEqual([splash]);
    expect([...result.splash]).toEqual(["extra"]);
  },
);

it("muestra las dos técnicas y destaca solo el estado público preparado", () => {
  const player = { id: "finisher", hp: 5, classId: "bard" } as PlayerView;
  const enemy = {
    hp: 10,
    effects: [{ kind: "burn", sourceId: "caster", remaining: 1 }],
  } as EnemyView;
  const game = {
    dungeon: { room: 1 },
    players: [
      player,
      { hp: 5, id: "caster", classId: "warrior" },
      { hp: 4, id: "guard", classId: "paladin" },
    ],
  } as GameView;
  const render = () =>
    renderToStaticMarkup(
      <ComboHint game={game} player={player} enemy={enemy} />,
    );
  expect(render()).not.toContain("Acorde de brasas");
  game.field = { threats: [], options: [], cover: [], rubble: [] };
  expect(render()).toContain("Melodía sagrada");
  expect(render()).toContain("Acorde de brasas · Preparado");
  enemy.effects![0].sourceId = "guard";
  expect(render()).not.toContain("Preparado");
});

it("reúne el daño adicional con el golpe correcto, sin repetir animación ni modificar los eventos", () => {
  const first = {
    id: "1",
    kind: "ATTACK",
    actorId: "hero",
    targetId: "a",
    text: "",
    amount: 10,
  };
  const second = { ...first, id: "2", targetId: "b" };
  const cue = { ...second, id: "3", kind: "COMBO_JUDGMENT" };
  const main = { ...second, id: "4", kind: "STATUS_DAMAGE", amount: 5 };
  const jump = { ...main, id: "5", targetId: "a", amount: 4 };
  const next = { ...first, id: "6" };
  const result = passiveImpacts([first, second, cue, main, jump, next]);
  expect(result.combos.size).toBe(1);
  expect(result.combos.get("2")).toEqual({ cue, damage: [main, jump] });
  expect(result.impactsFor(first)).toEqual([{ ...first, amount: 14 }]);
  expect(result.impactsFor(second)).toEqual([{ ...second, amount: 15 }]);
  expect(result.impactsFor(next)).toEqual([next]);
  expect([first.amount, second.amount]).toEqual([10, 10]);
});
