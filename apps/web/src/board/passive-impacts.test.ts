import { describe, expect, it } from "vitest";
import { passiveImpacts } from "./passive-impacts";

describe("impactos de pasivas", () => {
  const guard = {
    id: "g",
    kind: "GUARD",
    actorId: "paladin",
    targetId: "ally",
    amount: 3,
    text: "Protección",
  };
  const attack = {
    id: "a",
    kind: "ENEMY",
    actorId: "snake",
    targetId: "ally",
    amount: 7,
    text: "Golpe",
  };
  const reaction = {
    id: "r",
    kind: "REACTION",
    actorId: "mage",
    targetId: "snake",
    text: "Explosión tóxica",
  };
  const spell = { ...reaction, id: "s", kind: "ATTACK", amount: 15 };
  const damage = {
    id: "d",
    kind: "STATUS_DAMAGE",
    targetId: "goblin",
    amount: 4,
    text: "Explosión tóxica",
  };

  it("asocia cada transferencia al golpe correspondiente y al HP del protector", () => {
    const { byAttack } = passiveImpacts([
      guard,
      { id: "p", kind: "STATUS_APPLIED", targetId: "ally", text: "Veneno" },
      attack,
      { ...attack, id: "direct", targetId: "paladin" },
      { ...guard, id: "g2", amount: 1 },
      { ...attack, id: "a2" },
    ]);
    expect([...byAttack.keys()]).toEqual(["a", "a2"]);
    expect(byAttack.get("a")?.extra).toMatchObject([
      { targetId: "paladin", amount: 3 },
    ]);
    expect(byAttack.get("a2")?.extra).toMatchObject([
      { targetId: "paladin", amount: 1 },
    ]);
    expect(guard.targetId).toBe("ally");
  });

  it("reserva para el impacto solo el daño de área de la reacción", () => {
    const splash2 = { ...damage, id: "d2", targetId: "wisp" };
    const { byAttack, splash } = passiveImpacts([
      { ...damage, id: "before" },
      reaction,
      spell,
      damage,
      splash2,
      attack,
      { ...damage, id: "after" },
    ]);
    expect([...splash]).toEqual(["d", "d2"]);
    expect(byAttack.get("s")).toEqual({
      cue: reaction,
      extra: [damage, splash2],
    });
  });

  it("ignora señales incompletas o con otro objetivo", () => {
    const { byAttack, splash } = passiveImpacts([
      guard,
      { ...attack, targetId: "other" },
      reaction,
      { ...spell, actorId: "other" },
      damage,
      guard,
    ]);
    expect(byAttack.size).toBe(0);
    expect(splash.size).toBe(0);
  });
  it("presenta el reflejo y el eclipse en el impacto, aun con protección", () => {
    const reflection = { ...damage, actorId: "guardian", targetId: "mage" };
    const eclipse = {
      ...damage,
      id: "e",
      actorId: "selene",
      targetId: "paladin",
    };
    const { byAttack, splash } = passiveImpacts([
      reflection,
      { ...spell, targetId: "guardian" },
      guard,
      { ...attack, actorId: "selene" },
      eclipse,
    ]);
    expect(byAttack.get("s")?.extra).toEqual([reflection]);
    expect(byAttack.get("a")?.extra.map((e) => e.id)).toEqual(["g", "e"]);
    expect([...splash]).toEqual(["d", "e"]);
  });
});
