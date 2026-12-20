import type { Ability, Enemy, Game, Player } from "./index";

// Una fila por blanco. La vida perdida puede ser inferior al daño calculado
// por absorción o porque la víctima ya estaba a punto de caer.
export interface LabDamage {
  actorId?: string;
  targetId: string;
  kind: string;
  before: number;
  after: number;
  amount: number;
  absorbed?: number;
  defense?: number;
  flat?: number;
  power?: number;
  d20?: number;
  d6?: number;
  critical?: boolean;
  ability?: Ability;
  // Porcentaje verde de la ruleta jugada (impacto o esquiva).
  chance?: number;
  note?: string;
}

export type Impact = Omit<
  LabDamage,
  "targetId" | "before" | "after" | "amount" | "absorbed"
>;

export function recordImpact(
  game: Game,
  target: Player | Enemy,
  lost: number,
  amount: number,
  detail: Impact,
  absorbed = 0,
) {
  game.labDamage?.push({
    ...detail,
    targetId: target.id,
    before: target.hp + lost,
    after: target.hp,
    amount,
    ...(absorbed > 0 && { absorbed }),
  });
}
