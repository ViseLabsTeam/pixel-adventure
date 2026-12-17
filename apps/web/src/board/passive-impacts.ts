import type { GameView } from "@umbral/protocol";

type Event = GameView["events"][number];

// A single roll can damage several enemies. A reaction describes the next
// target, so it doesn't split the cast into two animations.
export function castTargets(events: Event[], index: number) {
  const first = events[index];
  const targets = [first];
  if (first.kind !== "ATTACK" || first.ability !== "ultimate") return targets;
  for (let i = index + 1; i < events.length; i++) {
    const event = events[i];
    if (event.actorId !== first.actorId) break;
    if (event.kind === "REACTION") continue;
    if (
      event.kind !== "ATTACK" ||
      event.ability !== "ultimate" ||
      !event.targetId
    )
      break;
    targets.push(event);
  }
  return targets;
}

// A guard or reaction belongs to one attack. The extra health changes happen
// on the same frame, without starting another attack or extending its delay.
export function passiveImpacts(events: Event[]) {
  const byAttack = new Map<string, { cue: Event; extra: Event[] }>();
  const splash = new Set<string>();
  for (const [index, cue] of events.entries()) {
    if (!cue.actorId || !cue.targetId) continue;
    if (cue.kind === "GUARD") {
      let next = index + 1;
      while (events[next]?.kind === "STATUS_APPLIED") next++;
      const attack = events[next];
      if (attack?.kind === "ENEMY" && attack.targetId === cue.targetId) {
        byAttack.set(attack.id, {
          cue,
          extra: [{ ...cue, targetId: cue.actorId }],
        });
      }
    }
    if (cue.kind !== "REACTION") continue;
    const attack = events[index + 1];
    if (
      attack?.kind !== "ATTACK" ||
      attack.actorId !== cue.actorId ||
      attack.targetId !== cue.targetId
    )
      continue;
    const extra: Event[] = [];
    for (let i = index + 2; events[i]?.kind === "STATUS_DAMAGE"; i++) {
      const damage = events[i];
      if (!damage.targetId || !damage.amount) continue;
      extra.push(damage);
      splash.add(damage.id);
    }
    byAttack.set(attack.id, { cue, extra });
  }
  return { byAttack, splash };
}
