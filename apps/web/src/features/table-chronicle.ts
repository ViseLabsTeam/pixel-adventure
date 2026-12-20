import type { GameView } from "@umbral/protocol";

type GameEvent = GameView["events"][number];

export function actionIcon(event: GameEvent) {
  if (event.kind === "XP_GAINED" || event.kind === "TALENT_LEARNED") return "★";
  if (event.kind === "COUNTER") return "↶";
  if (event.outcome === "dodge") return "↷";
  if (event.outcome === "critical") return "✹";
  if (event.kind === "DICE") return "⚄";
  return event.kind.startsWith("ATTACK") || event.kind === "ENEMY" ? "⚔" : "✦";
}

const actionKinds = new Set([
  "TRAP",
  "ALARM",
  "CROSS",
  "STAGE",
  "PULL",
  "LUNAR_PHASE",
  "ENCOUNTER",
  "XP_GAINED",
  "TALENT_LEARNED",
  "DICE",
  "ATTACK_D20",
  "ATTACK_MISS_ROLL",
  "ATTACK",
  "ENEMY",
  "MISS",
  "COUNTER",
  "STATUS_DAMAGE",
  "STATUS_APPLIED",
  "GUARD",
  "REACTION",
  "CONSECRATED_IMPACT",
  "EQUIP",
  "UNEQUIP",
  "HEAL",
  "DISCARD",
  "GATHER",
  "CHEST",
  "REVIVE",
  "OBELISK",
  "PILLAR",
  "BOSS_SUMMONED",
]);

export function recentActionEvents(events: readonly GameEvent[]): GameEvent[] {
  const actions: GameEvent[] = [];
  for (const event of events) {
    if (event.kind === "ROOM_START") {
      actions.length = 0;
      continue;
    }
    if (
      !actionKinds.has(event.kind) &&
      !(event.kind === "LOOT" && event.actorId)
    )
      continue;
    if (event.kind === "ATTACK") {
      const previous = actions.at(-1);
      if (
        previous?.kind === "ATTACK_D20" &&
        previous.actorId === event.actorId &&
        previous.targetId === event.targetId
      )
        actions.pop();
    }
    actions.push(event);
  }
  return actions.slice(-2);
}
