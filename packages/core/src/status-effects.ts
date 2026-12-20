// Duraciones de la demo. La unidad es una activación del portador,
// nunca un comando, una actualización del tablero o un segundo del reloj.
const definitions = {
  root: { name: "Raíces", duration: 1 },
  burn: { name: "Quemadura", duration: 2 },
  blaze: { name: "Quemadura intensa", duration: 2 },
  frost: { name: "Escarcha", duration: 1 },
  freeze: { name: "Congelación", duration: 1 },
  slow: { name: "Ralentización", duration: 1 },
  stun: { name: "Aturdimiento", duration: 1 },
  poison: { name: "Veneno", duration: 2 },
  bleed: { name: "Sangrado", duration: 2 },
  mark: { name: "Marca", duration: 2 },
  taunt: { name: "Provocación", duration: 1 },
  sunder: { name: "Armadura rota", duration: 2 },
} as const;

type Kind = keyof typeof definitions;
export type StatusEffect = {
  kind: Kind;
  remaining: number;
  sourceId: string;
};

type Carrier = { effects?: StatusEffect[] };

export const attackEffects: Record<
  string,
  Partial<Record<"basic" | "special" | "ultimate", Kind>>
> = {
  paladin: { basic: "taunt" },
  warrior: { special: "sunder", ultimate: "burn" },
  mage: { special: "freeze", ultimate: "stun" },
  archer: { special: "mark", ultimate: "bleed" },
  druid: { special: "root" },
  bard: { ultimate: "stun" },
  necromancer: {},
};

export function findEffect(target: Carrier, kind: Kind) {
  return target.effects?.find((effect) => effect.kind === kind);
}

export function applyEffect(target: Carrier, kind: Kind, sourceId: string) {
  if (kind === "burn" && findEffect(target, "blaze")) kind = "blaze";
  if (kind === "freeze" && target.effects)
    target.effects = target.effects.filter((e) => e.kind !== "frost");
  const prior = findEffect(target, kind);
  // Reiniciar el veneno en cada golpe impediría que llegara al segundo pulso.
  if (kind === "poison" && prior) return;
  const { duration, name } = definitions[kind];
  // Un acorde no acorta la Superconducción que ya aplicó el mago.
  if (kind === "stun" && prior && prior.remaining > duration) return;
  if (prior) {
    prior.sourceId = sourceId;
    prior.remaining = duration;
  } else {
    (target.effects ??= []).push({ kind, sourceId, remaining: duration });
  }
  return name;
}

export function expireEffects(target: Carrier) {
  if (!target.effects) return;
  const frozen = findEffect(target, "freeze");
  for (const effect of target.effects) effect.remaining--;
  target.effects = target.effects.filter((effect) => effect.remaining > 0);
  if (!target.effects.length) delete target.effects;
  if (frozen && frozen.remaining === 0)
    applyEffect(target, "frost", frozen.sourceId);
}

export function armor(target: Carrier & { defense: number; elite?: string }) {
  const defense = target.defense + (target.elite === "armored" ? 4 : 0);
  return findEffect(target, "sunder")
    ? Math.max(0, Math.floor(defense * 0.6))
    : defense;
}

export function markedDamage(target: Carrier, amount: number) {
  return findEffect(target, "mark") ? Math.ceil(amount * 1.25) : amount;
}
