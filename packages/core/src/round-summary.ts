import type { Game, Player } from "./index";
import { requireRule } from "./rule-error";

const measures = [
  "damageDealt",
  "damageTaken",
  "healing",
  "kills",
  "dodges",
  "revives",
  "criticals",
] as const;
type HeroTally = { playerId: string; assists: number } & Record<
  (typeof measures)[number],
  number
>;
export type RoundTally = { combos: number; heroes: HeroTally[] };
export type RoundSummary = RoundTally & { round: number };

function emptyHero(p: Player): HeroTally {
  return {
    playerId: p.id,
    damageDealt: 0,
    damageTaken: 0,
    healing: 0,
    kills: 0,
    dodges: 0,
    revives: 0,
    criticals: 0,
    assists: 0,
  };
}

// Las estadísticas de expedición ya descuentan escudos y exceso de daño.
// Sumamos sus diferencias antes de que el guardado recorte los eventos.
export function trackRound(input: Game, next: Game) {
  if (next.labDamage) return;
  const ended = !next.plan || input.round !== next.round;
  if (!input.plan && next.plan) delete next.roundSummary;
  if (next.plan && (!input.plan || ended)) {
    next.plan.tally = { combos: 0, heroes: next.players.map(emptyHero) };
  }
  // Un guardado anterior no tiene datos fiables del inicio de esta ronda.
  const tally = input.plan?.tally;
  if (!tally) return;
  const events = next.events.slice(input.events.length);
  const updated = {
    combos:
      tally.combos + events.filter((e) => e.kind.startsWith("COMBO_")).length,
    heroes: tally.heroes.map((row) => {
      const before = input.players.find(
        (p) => p.id === row.playerId,
      )?.battleStats;
      const after = next.players.find(
        (p) => p.id === row.playerId,
      )?.battleStats;
      const hero = { ...row };
      for (const key of measures)
        hero[key] += (after?.[key] ?? 0) - (before?.[key] ?? 0);
      if (
        events.some(
          (e) => e.actorId === row.playerId && e.kind.startsWith("ASSIST_"),
        )
      )
        hero.assists++;
      return hero;
    }),
  };
  if (ended) next.roundSummary = { round: input.round, ...updated };
  else if (next.plan) next.plan.tally = updated;
}

export function validateRoundData(game: Game) {
  const check = (valid: boolean) =>
    requireRule(
      valid,
      "INCOMPATIBLE_SAVE",
      "El resumen guardado no corresponde a la ronda.",
    );
  const summary = game.roundSummary;
  const plan = game.plan;
  if (plan?.tally) {
    if (plan.step !== "resolve") check(plan.tally.combos === 0);
    for (const hero of plan.tally.heroes) {
      if (!hero.assists) continue;
      const actor = game.players.find((p) => p.id === hero.playerId);
      const active = game.players.find((p) => p.id === game.activePlayerId);
      check(
        plan.step === "resolve" &&
          hero.assists === 1 &&
          !!actor &&
          (!!game.enemySequence || (!!active && actor.slot < active.slot)) &&
          plan.orders.some(
            (o) => o.playerId === hero.playerId && o.order.kind === "assist",
          ),
      );
    }
  }
  if (summary) {
    check(
      !!game.tactical &&
        !!game.dungeon &&
        game.status !== "LOBBY" &&
        (summary.round === game.round - 1 ||
          (!game.plan && summary.round === game.round)),
    );
  }
  for (const tally of [game.plan?.tally, summary]) {
    if (!tally) continue;
    check(
      tally.heroes.length === game.players.length &&
        new Set(tally.heroes.map((h) => h.playerId)).size ===
          game.players.length,
    );
    for (const hero of tally.heroes) {
      const player = game.players.find((p) => p.id === hero.playerId);
      check(
        !!player &&
          measures.every(
            (key) => hero[key] <= (player.battleStats?.[key] ?? 0),
          ),
      );
    }
  }
}
