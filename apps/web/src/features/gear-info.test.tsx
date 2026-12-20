import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ItemView, PlayerView } from "@umbral/protocol";
import { GearReward, chestButtons, rarityName } from "./gear-info";
import { InventoryDialog } from "./inventory-dialog";

const gear: NonNullable<ItemView["gear"]> = {
  rarity: "rare",
  affix: { stat: "accuracy", value: 1 },
  set: {
    id: "mage",
    name: "Círculo astral",
    two: { stat: "resistance", value: 1 },
    four: { stat: "magicDamage", value: 3 },
  },
};
const item: ItemView = {
  id: "helm",
  name: "Diadema astral",
  definitionId: "mage-set-helm",
  slot: "helmet",
  ownerId: "mage",
  allowedClasses: ["mage"],
  defense: 2,
  resistance: 1,
  heal: 0,
  restoreResource: 0,
  gear,
};
const items = {
  helm: item,
  boots: { ...item, id: "boots", slot: "boots" as const },
  spare: { ...item, id: "spare" },
};
const equipment: PlayerView["equipment"] = {
  helmet: "helm",
  boots: "boots",
  chest: null,
  weapon: null,
  pants: null,
  gloves: null,
};

describe("equipo por clase", () => {
  it("muestra la rareza, el afijo y los bonos solo de piezas equipadas al consultar fuera del turno", () => {
    const html = renderToStaticMarkup(
      <InventoryDialog
        item={item}
        equipment={equipment}
        items={items}
        selection={{
          origin: "equipment",
          slot: "helmet",
          itemId: item.id,
          revision: 3,
        }}
        bagPosition={-1}
        hasSpace
        enabled={false}
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );
    expect(html).toContain("Rara");
    expect(html).toContain("Precisión");
    expect(html).toContain("Defensa física");
    expect(html).toContain("Círculo astral · 2/6 equipadas");
    expect(html).toContain("6 piezas");
    expect(html).toContain('data-active="true"');
    expect(html).toContain('data-active="false"');
    expect(html).not.toContain("Confirmar");
    expect(rarityName()).toBe("Común");
  });
  it.each([
    [false, false, true],
    [true, false, false],
    [true, true, true],
  ])("reclamar con permiso %s y bolsa llena %s", (enabled, full, disabled) => {
    const inventory = ["a", "b", "c", full ? "d" : null];
    const reward = {
      name: item.name,
      level: 2,
      gear,
      defense: 2,
      resistance: 1,
    };
    const html = renderToStaticMarkup(
      <GearReward
        reward={reward}
        player={{ equipment, inventory }}
        items={items}
        enabled={enabled}
        claim={() => {}}
      />,
    );
    expect(html).toContain("Reclamar nivel 2");
    expect(html).toContain("Defensa física");
    expect(html.includes('disabled=""')).toBe(disabled);
    expect(html.includes("Bolsa llena")).toBe(full);
  });
  it("omite cofres abiertos sin botín y nombra la pieza que se puede recoger", () => {
    const pos = { x: 1, y: 0 };
    const buttons = chestButtons({
      items,
      chests: [
        { ...pos, id: "closed", opened: false },
        { ...pos, id: "empty", opened: true },
        { ...pos, id: "loot", opened: true, lootId: "helm" },
      ],
    });
    expect(buttons.map((b) => b.name)).toEqual([
      "Cofre sellado",
      "Diadema astral",
    ]);
  });
});
