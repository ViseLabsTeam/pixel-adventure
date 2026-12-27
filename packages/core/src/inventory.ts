import type {
  ClassId,
  Content,
  EquipmentSlot,
  Game,
  Item,
  Player,
} from "./index";
import { requireRule } from "./rule-error";

export function canOwnItem(
  content: Content,
  definitionId: string,
  classId: ClassId,
) {
  if (!Object.hasOwn(content.items, definitionId)) return false;
  const item = content.items[definitionId];
  return (
    item.allowedClasses.includes(classId) &&
    (item.slot === null || item.allowedClasses.length === 1) &&
    (!item.gear || item.gear.set.id === classId)
  );
}

export function itemSlots(player: Player, slot: EquipmentSlot | null) {
  return slot === null ? player.potions : player.inventory;
}

export function validItemOrigin(game: Game, item: Item, content: Content) {
  const { originId, ownerId, id, definitionId } = item;
  if (!game.dungeon) return originId === undefined;
  const issuer = game.players.find((p) => id.startsWith(p.id + ":"));
  if (originId === undefined) return !issuer || issuer.id === ownerId;
  if (!ownerId || originId === ownerId) return false;
  const original = game.players.find((p) => p.id === originId);
  if (!original || !canOwnItem(content, definitionId, original.classId))
    return false;
  // Los objetos del mapa tienen claves propias. Las recompensas personales
  // conservan el prefijo del viajero que las obtuvo.
  return !issuer || issuer.id === originId;
}

export function freeItemSlot(slots: (string | null)[]) {
  const index = slots.indexOf(null);
  requireRule(
    index >= 0,
    "INVENTORY_FULL",
    "No hay espacio en las casillas correspondientes.",
  );
  return index;
}
