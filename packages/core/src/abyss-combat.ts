import type { Content, Enemy, Game, Point } from "./index";
import { requireRule } from "./rule-error";
import { enemyRole } from "./enemy-tactics";

type Abyss = NonNullable<Game["abyss"]>;

const stages = [1, 2, 3] as const;
const chambers = [1, 2, 1, 2, 3] as const;
const sovereigns = {
  1: "Gorr, rey de la horda",
  2: "Náyra, devoraalmas",
  3: "Azrak, la brasa eterna",
};

export function waveLayout(wave: number) {
  requireRule(
    Number.isSafeInteger(wave) && wave > 0,
    "INCOMPATIBLE_SAVE",
    "Oleada inválida.",
  );
  const stage = stages[Math.floor((wave - 1) / 5) % stages.length];
  return {
    stage,
    room: chambers[(wave - 1) % chambers.length],
    sovereign: wave % 25 === 0 ? sovereigns[stage] : undefined,
  };
}

// Las mismas reservas de vida por rol evitan que volver al patio tras las
// Forjas reduzca de golpe los PV. Se conservan las defensas de cada bioma.
export function waveHp(abyss: Abyss, template: Enemy, content: Content) {
  const role = enemyRole(template);
  const boss = role === "boss";
  const base = boss
    ? content.finalBoss
    : content.enemies.find((e) => enemyRole(e) === role);
  requireRule(base, "MISSING_ENEMY", "Falta una plantilla base del Abismo.");
  const hp = base.maxHp + (abyss.wave - 1) * (boss ? 5 : 1);
  const percent =
    100 + 20 * abyss.curses.hide + (boss && abyss.wave % 25 === 0 ? 25 : 0);
  return Math.round((hp * percent) / 100);
}

export function waveAttackBonus(game: Game, enemy: Enemy, boss: boolean) {
  const a = game.abyss;
  if (!a) return 0;
  const bonus = Math.floor((a.wave - 1) / 5) + 2 * a.curses.fury;
  if (!boss || a.wave % 25 !== 0) return bonus;
  const stacks =
    game.stage === 3
      ? game.round - 1
      : game.enemies.filter(
          (e) =>
            e.id !== enemy.id && (game.stage === 1 ? e.hp > 0 : e.hp === 0),
        ).length;
  return bonus + Math.max(0, Math.min(6, stacks));
}

// La arena más chica deja 32 casillas en x ≥ 4 después de los muros.
// Reservamos dos para la dificultad y el resto del tablero para trampas
// y jugadores. Los enemigos de la formación inicial mantienen sus puestos.
export function waveReinforcements(
  wave: number,
  map: { width: number; height: number; walls: Point[] },
  enemies: Enemy[],
  kinds: { rogue: string; ranged: string; tank: string; support: string },
  spawn: (kind: string, x: number, y: number, light: boolean) => Enemy,
  extra: number,
) {
  const count = Math.min(
    30 + extra - enemies.length,
    Math.floor((wave - 1) / 4),
  );
  if (count <= 0) return;
  const free: Point[] = [];
  for (let x = 4; x < map.width; x++)
    for (let y = 0; y < map.height; y++)
      if (
        !map.walls.some((p) => p.x === x && p.y === y) &&
        !enemies.some((e) => e.x === x && e.y === y)
      )
        free.push({ x, y });
  requireRule(
    free.length >= count,
    "MISSING_ENEMY",
    "No hay espacio para los refuerzos del Abismo.",
  );
  const roles = ["rogue", "ranged", "tank", "support"] as const;
  for (let i = 0; i < count; i++) {
    const role = roles[i % roles.length];
    const score = ({ x, y }: Point) =>
      role === "rogue"
        ? Math.abs(y - 3) * 4 - x
        : role === "tank"
          ? -x * 4 - Math.abs(y - 3)
          : x * 4 - Math.abs(y - 3);
    free.sort((a, b) => score(b) - score(a));
    const point = free.shift()!;
    const enemy = spawn(kinds[role], point.x, point.y, true);
    enemies.push({
      ...enemy,
      id: `abyss-${wave}-${i + 1}`,
      name: `${enemy.name} · Abismo ${i + 1}`,
    });
  }
}
