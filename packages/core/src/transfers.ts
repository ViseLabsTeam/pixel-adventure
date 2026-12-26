import { addEvent } from "./combat";
import { pendingCurse } from "./council";
import type { Content, Game, Player } from "./index";
import { canOwnItem, freeItemSlot, itemSlots } from "./inventory";
import { requireRule } from "./rule-error";

export type TransferAction =
  | { type: "TRANSFER_ITEM"; targetId: string; itemId: string }
  | { type: "TRANSFER_COINS"; targetId: string; amount: number };

export function transfer(
  game: Game,
  sender: Player,
  action: TransferAction,
  content: Content,
) {
  const recipient = game.players.find((p) => p.id === action.targetId);
  requireRule(
    recipient && recipient !== sender,
    "INVALID_TARGET",
    "Elegí a otro viajero de la mesa.",
  );
  requireRule(
    game.dungeon?.treasure && !game.dungeon.ready.includes(recipient.id),
    "WRONG_PHASE",
    "Solo podés compartir durante el descanso, antes de que ambos estén listos.",
  );
  const actors = { actorId: sender.id, targetId: recipient.id };
  const from = sender.name + " (J" + (sender.slot + 1) + ")";
  const to = recipient.name + " (J" + (recipient.slot + 1) + ")";
  if (action.type === "TRANSFER_COINS") {
    const { amount } = action;
    requireRule(
      Number.isSafeInteger(amount) && amount > 0 && amount <= 50,
      "INVALID_AMOUNT",
      "Ingresá una cantidad entera de 1 a 50.",
    );
    requireRule(
      (sender.coins ?? 0) >= amount,
      "NO_COINS",
      "Te faltan monedas para esa entrega.",
    );
    const total = (recipient.coins ?? 0) + amount;
    requireRule(
      total <= 50,
      "COIN_LIMIT",
      "El destinatario no puede guardar más de 50 monedas.",
    );
    sender.coins = sender.coins! - amount;
    recipient.coins = total;
    const unit = amount === 1 ? "moneda" : "monedas";
    addEvent(
      game,
      "COIN_TRANSFER",
      `${from} entregó ${amount} ${unit} a ${to}.`,
      undefined,
      { ...actors, amount },
    );
    return;
  }

  const { itemId } = action;
  const item = Object.hasOwn(game.items, itemId) && game.items[itemId];
  requireRule(
    item && item.ownerId === sender.id,
    "INVALID_ITEM",
    "Ese objeto no te pertenece.",
  );
  const source = itemSlots(sender, item.slot);
  const index = source.indexOf(itemId);
  requireRule(
    index >= 0 && sender.rune !== itemId && !pendingCurse(game, item),
    "ITEM_LOCKED",
    "Solo podés entregar objetos libres de la bolsa o del cinturón.",
  );
  requireRule(
    canOwnItem(content, item.definitionId, recipient.classId),
    "ITEM_WRONG_CLASS",
    "La clase del destinatario no puede usar ese objeto.",
  );
  const destination = itemSlots(recipient, item.slot);
  const free = freeItemSlot(destination);
  // La clave original también identifica la tirada del cofre o del encuentro.
  // Al devolver la pieza a su primer dueño se recupera la forma original.
  item.originId ??= sender.id;
  if (recipient.id === item.originId) delete item.originId;
  item.ownerId = recipient.id;
  source[index] = null;
  destination[free] = itemId;
  addEvent(
    game,
    "ITEM_TRANSFER",
    `${from} entregó ${item.name} a ${to}.`,
    undefined,
    { ...actors, itemId },
  );
}
