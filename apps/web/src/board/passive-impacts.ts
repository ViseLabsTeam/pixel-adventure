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
  const byAttack = new Map<string, { cue?: Event; extra: Event[] }>();
  const combos = new Map<string, { cue: Event; damage: Event[] }>();
  const bonuses = new Map<string, number>();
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
    if (cue.kind.startsWith("COMBO_")) {
      // Incluye todos los blancos de esta tirada, sin enlazar un segundo
      // ataque del mismo viajero al recuperar varias revisiones juntas.
      const hits: Event[] = [];
      for (
        let i = index - 1;
        i >= 0 && events[i].actorId === cue.actorId;
        i--
      ) {
        const hit = events[i];
        if (hit.kind === "ATTACK") hits.push(hit);
        else if (hit.kind !== "REACTION" && hit.kind !== "RESOURCE") break;
      }
      const attack =
        cue.kind === "COMBO_MELODY"
          ? hits[0]
          : hits.find((hit) => hit.targetId === cue.targetId);
      if (!attack) continue;
      const combo = { cue, damage: [] as Event[] };
      combos.set(attack.id, combo);
      if (cue.kind === "COMBO_MELODY") continue;
      const group = byAttack.get(attack.id) ?? { extra: [] };
      for (let i = index + 1; events[i]?.kind === "STATUS_DAMAGE"; i++) {
        const damage = events[i];
        if (
          !damage.targetId ||
          !damage.amount ||
          damage.actorId !== cue.actorId
        )
          continue;
        combo.damage.push(damage);
        // Un blanco de la definitiva ya tiene su propia barra y cifra.
        // Sumamos el bonus visual para no animar dos barras superpuestas.
        const direct = hits.find((hit) => hit.targetId === damage.targetId);
        if (direct)
          bonuses.set(direct.id, (bonuses.get(direct.id) ?? 0) + damage.amount);
        else group.extra.push(damage);
        splash.add(damage.id);
      }
      byAttack.set(attack.id, group);
      continue;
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
  // El reflejo se resuelve durante el cálculo del golpe. El área de
  // Selene llega después. Ambos deben verse al impactar el ataque original.
  for (const [i, damage] of events.entries()) {
    if (
      damage.kind !== "STATUS_DAMAGE" ||
      !damage.actorId ||
      !damage.targetId ||
      splash.has(damage.id)
    )
      continue;
    const attack =
      damage.actorId === "selene"
        ? events
            .slice(0, i)
            .reverse()
            .find((e) => e.kind === "ENEMY" && e.actorId === damage.actorId)
        : events
            .slice(i + 1)
            .find(
              (e) =>
                (e.kind === "ATTACK" || e.kind === "COUNTER") &&
                e.targetId === damage.actorId &&
                e.actorId === damage.targetId,
            );
    if (!attack) continue;
    const group = byAttack.get(attack.id) ?? { extra: [] };
    group.extra.push(damage);
    byAttack.set(attack.id, group);
    splash.add(damage.id);
  }
  function impactsFor(hit: Event) {
    const bonus = bonuses.get(hit.id);
    return [
      bonus ? { ...hit, amount: (hit.amount ?? 0) + bonus } : hit,
      ...(byAttack.get(hit.id)?.extra ?? []),
    ];
  }
  return { byAttack, splash, combos, impactsFor };
}
