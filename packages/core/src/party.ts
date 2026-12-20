import type { ClassId, Player } from "./index";

export const partyLimit = 6;

export function classBlocked(party: readonly Player[], classId: ClassId) {
  return party.some((p) => p.classId === classId);
}

export function validParty(party: readonly Player[]) {
  return (
    party.length <= partyLimit &&
    new Set(party.map((p) => p.id)).size === party.length &&
    party.every((p, slot) => {
      if (p.slot !== slot) return false;
      const prior = party.slice(0, slot);
      if (
        p.classId === "druid" ||
        p.classId === "bard" ||
        p.classId === "necromancer"
      )
        return !classBlocked(prior, p.classId);
      // Antes se admitían repeticiones en las primeras cuatro plazas y,
      // después, un segundo héroe de cada clase original como refuerzo.
      return (
        slot < 4 || prior.filter((q) => q.classId === p.classId).length < 2
      );
    })
  );
}
