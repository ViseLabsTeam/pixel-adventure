import { useEffect, useRef, useState } from "react";
import type { Command, GameView } from "@umbral/protocol";
import { GearDetails } from "./gear-info";
import { GearComparison } from "./gear-comparison";

type Slot = keyof GameView["players"][number]["equipment"];
export type InventorySelection = {
  itemId: string;
  revision: number;
} & ({ origin: "bag" | "potion" } | { origin: "equipment"; slot: Slot });
type InventoryAction = Extract<
  Command["action"],
  { type: "EQUIP" | "UNEQUIP" | "USE_ITEM" | "DISCARD_ITEM" }
>;
const labels = {
  EQUIP: "equipar",
  UNEQUIP: "desequipar",
  USE_ITEM: "usar",
  DISCARD_ITEM: "descartar",
};

export function InventoryDialog({
  selection,
  rune,
  item,
  equipment,
  items,
  replacedItem,
  bagPosition,
  hasSpace,
  enabled,
  plan,
  onConfirm,
  onCancel,
}: {
  selection: InventorySelection;
  rune?: string;
  item: GameView["items"][string];
  equipment: GameView["players"][number]["equipment"];
  items: GameView["items"];
  replacedItem?: GameView["items"][string];
  bagPosition: number;
  hasSpace: boolean;
  enabled: boolean;
  plan?: GameView["plan"];
  onConfirm: (action: InventoryAction) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const sent = useRef(false);
  const [operation, setOperation] = useState<InventoryAction["type"]>(
    selection.origin === "equipment"
      ? "UNEQUIP"
      : item.heal > 0 || item.restoreResource > 0
        ? "USE_ITEM"
        : "EQUIP",
  );
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    cancel.current?.focus();
    return () => element?.close();
  }, []);
  const blocked =
    (operation === "UNEQUIP" && !hasSpace) ||
    (operation === "USE_ITEM" && plan?.potionUsed);
  const description =
    operation === "DISCARD_ITEM"
      ? `El objeto se eliminará de ${selection.origin === "potion" ? "tus casillas de pociones" : "tu bolsa"} y no podrá recuperarse.`
      : operation === "USE_ITEM"
        ? blocked
          ? "Ya usaste una poción esta ronda."
          : item.definitionId === "tonic"
            ? "Recuperás 6 PV y ganás +3 de daño en tus dos próximos turnos."
            : item.definitionId === "cleanse"
              ? "Recuperás 8 PV y eliminás veneno y raíces."
              : "Recuperás hasta 12 PV y 100 de recurso."
        : operation === "UNEQUIP"
          ? blocked
            ? "La bolsa está llena. Liberá un espacio antes de desequipar."
            : "La pieza pasará al primer espacio libre de tu bolsa."
          : replacedItem
            ? `${replacedItem.name} volverá al espacio ${bagPosition + 1} de tu bolsa.`
            : `Se equipará ${item.name} y quedará libre el espacio ${bagPosition + 1} de tu bolsa.`;
  function confirm() {
    if (!enabled || blocked || sent.current) return;
    sent.current = true;
    if (operation === "UNEQUIP" && selection.origin === "equipment")
      onConfirm({ type: "UNEQUIP", slot: selection.slot });
    else if (operation !== "UNEQUIP")
      onConfirm({ type: operation, itemId: item.id });
  }
  return (
    <dialog
      className="inventory-dialog gear-dialog"
      ref={dialog}
      aria-labelledby="inventory-dialog-title"
      aria-describedby="inventory-dialog-description"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="inventory-dialog-title">
        {item.slot && operation !== "DISCARD_ITEM"
          ? "Códice de equipo"
          : item.name}
      </h2>
      {item.slot && operation !== "DISCARD_ITEM" && (
        <GearComparison
          item={item}
          equipment={equipment}
          items={items}
          rune={rune}
          removing={selection.origin === "equipment"}
        />
      )}
      {item.slot && (
        <details className="codex-more">
          <summary>Atributos de {item.name}</summary>
          {rune === item.id && (
            <p>
              ✦ Runa del herrero ·{" "}
              {item.slot === "weapon"
                ? "+2 de daño"
                : "+2 de armadura y resistencia mágica"}{" "}
              al equipar.
            </p>
          )}
          <GearDetails item={item} equipment={equipment} items={items} />
        </details>
      )}
      {enabled && selection.origin !== "equipment" && (
        <div
          className="inventory-dialog-options"
          aria-label="Acción del objeto"
        >
          <button
            type="button"
            className="button"
            aria-pressed={operation !== "DISCARD_ITEM"}
            onClick={() =>
              setOperation(
                item.heal > 0 || item.restoreResource > 0
                  ? "USE_ITEM"
                  : "EQUIP",
              )
            }
          >
            {item.heal > 0 || item.restoreResource > 0 ? "Usar" : "Equipar"}
          </button>
          <button
            type="button"
            className="button"
            aria-pressed={operation === "DISCARD_ITEM"}
            onClick={() => setOperation("DISCARD_ITEM")}
          >
            Descartar
          </button>
        </div>
      )}
      <p id="inventory-dialog-description">
        {enabled
          ? description
          : plan
            ? "Podés modificar el equipo antes de confirmar tu posición."
            : "Podés modificar el equipo en tu turno si tenés una acción disponible."}
      </p>
      {enabled && !blocked && (
        <p className="inventory-dialog-cost">
          {plan
            ? "Una poción por ronda. Conservás tu ataque."
            : "Gastás tu acción y cerrás el movimiento."}
        </p>
      )}
      <div className="inventory-dialog-buttons">
        <button
          type="button"
          className="button"
          ref={cancel}
          onClick={onCancel}
        >
          {enabled ? "Cancelar" : "Cerrar"}
        </button>
        {enabled && (
          <button
            type="button"
            className={`button ${operation === "DISCARD_ITEM" ? "inventory-discard" : "gold"}`}
            disabled={!enabled || blocked}
            onClick={confirm}
          >
            Confirmar {labels[operation]}
          </button>
        )}
      </div>
    </dialog>
  );
}
