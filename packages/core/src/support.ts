import type { Ability, Content, Game, Player } from "./index";
import { addEvent } from "./combat";
import { talentBonus } from "./progression";
import { onBoard } from "./sanctuary";

// Los empates favorecen al primero en orden de turno. La vista y el ataque
// comparten esta selección para que el control pueda anticipar la pasiva.
export function passiveTarget(game: Game, caster: Player, cap: number) {
  let target: Player | undefined;
  let mostMissing = 0;
  for (const member of game.players) {
    if (!onBoard(member)) continue;
    const missing =
      caster.classId === "druid"
        ? member.stats.maxHp - member.hp
        : member.id === caster.id
          ? 0
          : cap - member.resource;
    if (missing > mostMissing) {
      mostMissing = missing;
      target = member;
    }
  }
  return target;
}

export function supportOnHit(
  game: Game,
  content: Content,
  caster: Player,
  ability: Ability,
) {
  const healing = caster.classId === "druid";
  if (!healing && caster.classId !== "bard") return;
  const basic = ability === "basic";
  if (!basic && ability !== (healing ? "ultimate" : "special")) return;
  const cap = content.resource.max;
  const single = basic ? passiveTarget(game, caster, cap) : undefined;
  const bonus = basic ? 0 : talentBonus(caster, content, "support");
  const power = (healing ? (basic ? 4 : 12) : basic ? 25 : 75) + bonus;
  for (const member of game.players) {
    if (
      !onBoard(member) ||
      (basic && member !== single) ||
      (!healing && member.id === caster.id)
    )
      continue;
    const missing = healing
      ? member.stats.maxHp - member.hp
      : cap - member.resource;
    const amount = Math.min(missing, power);
    if (amount <= 0) continue;
    if (healing) member.hp += amount;
    else member.resource += amount;
    addEvent(
      game,
      healing ? "HEAL" : "RESOURCE",
      `${caster.name} restaura ${amount} de ${healing ? "vida" : "recurso"} a ${member.name}.`,
      undefined,
      { actorId: caster.id, targetId: member.id, amount, ability },
    );
  }
}
