import { moonSites, resources } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import { chestButtons } from "./gear-info";

type Nearby =
  | GameView["interactables"][number]
  | GameView["zones"][number]
  | ReturnType<typeof chestButtons>[number];

function interaction(game: GameView, player: PlayerView, object: Nearby) {
  const ready = (label: string, disabled = false) => ({ label, disabled });
  if ("opened" in object && object.opened && object.lootId) {
    const item = game.items[object.lootId];
    const potions = item?.slot === null;
    if (
      game.stage === 2 &&
      !(potions ? player.potions : player.inventory).includes(null)
    )
      return ready(potions ? "Pociones llenas" : "Bolsa llena", true);
    return ready(`Recoger ${object.name}`);
  }
  if (game.stage === 2) {
    if ("opened" in object) return ready("Abrir cofre lunar");
    switch (object.kind) {
      case "lotus":
        return player.potions.includes(null)
          ? ready("Loto · +1 poción")
          : ready("Pociones llenas", true);
      case "reviver":
        return game.players.some((p) => p.hp === 0)
          ? ready("Revivir · 1 PV")
          : ready("Sin caídos", true);
      case "fountain": {
        if (object.used) return ready("Fuente usada", true);
        const hp = Math.min(8, player.stats.maxHp - player.hp);
        return hp > 0
          ? ready(`Beber · +${hp} PV`)
          : ready("Vida al máximo", true);
      }
      case "obelisk": {
        const amount = Math.min(100, 300 - player.resource);
        const name = resources[player.classId].name;
        return amount > 0
          ? ready(`Obelisco · +${amount} ${name}`)
          : ready(`${name} al máximo`, true);
      }
    }
  }
  if (game.stage === 1 && object.id === "exit")
    return ready("Cruzar al Santuario");
  if ("kind" in object && object.kind === "pillar")
    return ready(`Activar ${object.name}`);
  return ready(`Interactuar: ${object.name}`);
}

export function siteActions(game: GameView, player: PlayerView) {
  return [
    ...chestButtons(game),
    ...game.zones,
    ...game.interactables.filter((o) => !o.used),
  ]
    .filter((o) => Math.abs(player.x - o.x) + Math.abs(player.y - o.y) <= 1)
    .map((o) => ({
      id: o.id,
      ...interaction(game, player, o),
      description:
        game.stage === 2
          ? moonSites.find((s) => s.id === o.id)?.description
          : undefined,
    }));
}
