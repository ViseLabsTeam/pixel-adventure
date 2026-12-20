import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ItemView, PlayerView } from "@umbral/protocol";
import { GearComparison } from "./gear-comparison";

const gear: NonNullable<ItemView["gear"]> = {
  rarity: "rare",
  affix: { stat: "accuracy", value: 1 },
  set: {
    id: "mage",
    name: "Círculo astral",
    two: { stat: "resistance", value: 2 },
    four: { stat: "magicDamage", value: 3 },
  },
};
const slots = [
  "weapon",
  "helmet",
  "chest",
  "boots",
  "gloves",
  "pants",
] as const;
function piece(
  slot: (typeof slots)[number],
  id: string,
  enchantment?: ItemView["gear"],
): ItemView {
  return {
    id,
    name: id,
    definitionId: id,
    slot,
    ownerId: "a",
    allowedClasses: ["mage"],
    defense: 1,
    resistance: 1,
    heal: 0,
    restoreResource: 0,
    gear: enchantment,
  };
}

function kit(count: number) {
  const equipment: PlayerView["equipment"] = {
    weapon: null,
    helmet: null,
    chest: null,
    boots: null,
    gloves: null,
    pants: null,
  };
  const items: Record<string, ItemView> = {};
  for (const slot of slots.slice(0, count)) {
    items[slot] = piece(slot, slot, gear);
    equipment[slot] = slot;
  }
  return { equipment, items };
}

describe("códice de equipo", () => {
  it.each([2, 4, 6] as const)(
    "anuncia cuándo se activa o se pierde el bono de %i piezas",
    (n) => {
      const item = piece(slots[n - 1], "nueva", gear);
      const gain = renderToStaticMarkup(
        <GearComparison {...kit(n - 1)} item={item} />,
      );
      expect(gain).toContain(`Activás el bono de ${n} piezas`);
      const current = kit(n);
      const loss = renderToStaticMarkup(
        <GearComparison
          {...current}
          item={current.items[slots[n - 1]]}
          removing
        />,
      );
      expect(loss).toContain(`Perdés el bono de ${n} piezas`);
      if (n === 2) {
        expect(gain).toContain("▲ +3</b> Resistencia mágica");
        expect(loss).toContain("▼ −3</b> Resistencia mágica");
      } else if (n === 4) {
        expect(gain).toContain("▲ +3</b> Daño mágico");
        expect(loss).toContain("▼ −3</b> Daño mágico");
      } else {
        expect(gain).toContain("recuperás 50 de recurso");
        expect(loss).toContain("recuperás 50 de recurso");
        expect(loss).not.toContain('data-stat="magicDamage"');
      }
    },
  );
  it("compara maldición, poder de arma y runa sin duplicar bonos de conjunto", () => {
    const item = piece("weapon", "Aguja", {
      ...gear,
      cursed: true,
      rarity: "legendary",
    });
    const current = kit(6);
    const before = structuredClone(current);
    const html = renderToStaticMarkup(
      <GearComparison {...current} rune="weapon" item={item} />,
    );
    expect(html).toContain("Conservás 6/6");
    expect(html).not.toContain("gear-threshold");
    expect(html).not.toContain('data-stat="accuracy"');
    expect(html).toContain("▼ −2</b> Defensa física");
    expect(html).toContain("▼ −2</b> Resistencia mágica");
    expect(html).toContain("▲ +1</b> Daño mágico");
    expect(html).toContain("▲ +1</b> Daño físico");
    expect(html).toContain("Ganás Primer filo");
    expect(html).toContain("Maldición");
    expect(current).toEqual(before);
  });
  it("mantiene el bono de 2 piezas al salir una pechera con runa de un conjunto de 3", () => {
    const html = renderToStaticMarkup(
      <GearComparison
        {...kit(3)}
        item={piece("chest", "coraza común")}
        rune="chest"
      />,
    );
    expect(html).toContain("3 → 2/6");
    expect(html).not.toContain("gear-threshold");
    expect(html).toContain("▼ −2</b> Defensa física");
    expect(html).toContain("▼ −2</b> Resistencia mágica");
    expect(html).toContain("▼ −1</b> Precisión");
  });
  it("conserva un poder idéntico y omite los aportes que se compensan", () => {
    const current = kit(6);
    const legendary = { ...gear, rarity: "legendary" as const };
    current.items.weapon.gear = legendary;
    const html = renderToStaticMarkup(
      <GearComparison
        {...current}
        item={piece("weapon", "igual", legendary)}
      />,
    );
    expect(html).toContain("Sin cambios de atributos");
    expect(html).not.toContain("Perdés");
    expect(html).not.toContain("Ganás");
  });
});
