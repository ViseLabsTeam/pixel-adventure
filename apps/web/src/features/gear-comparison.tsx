import type { GameView, ItemView, PlayerView } from "@umbral/protocol";
import {
  attributes,
  equippedCount,
  rarityName,
  relicPowers,
  setBonus,
} from "./gear-info";
import { CurseSeal, Relic } from "./relic";

type Props = {
  equipment: PlayerView["equipment"];
  items: GameView["items"];
  item: ItemView;
  rune?: string;
  removing?: boolean;
};

// Aportes de la pieza y su conjunto antes de aplicar efectos sobre el héroe.
function bonuses(
  item: ItemView | undefined,
  count: number,
  set: NonNullable<ItemView["gear"]>["set"] | undefined,
  rune?: string,
) {
  const gear = item?.gear;
  const runed = item && item.id === rune;
  const power =
    (runed && item.slot === "weapon" ? 2 : 0) + (gear?.cursed ? 3 : 0);
  const ward =
    (runed && item.slot === "chest" ? 2 : 0) - (gear?.cursed ? 2 : 0);
  const total = {
    physicalDamage: (item?.physicalDamage ?? 0) + power,
    magicDamage: (item?.magicDamage ?? 0) + power,
    defense: (item?.defense ?? 0) + ward,
    resistance: (item?.resistance ?? 0) + ward,
    accuracy: 0,
    dodge: 0,
    agility: 0,
  };
  if (gear) total[gear.affix.stat] += gear.affix.value;
  if (set && count >= 2) total[set.two.stat] += set.two.value;
  if (set && count >= 4) total[set.four.stat] += set.four.value;
  return total;
}

function powerOf(piece?: ItemView) {
  return piece?.slot === "weapon" && piece.gear?.rarity === "legendary"
    ? relicPowers[piece.gear.affix.stat]
    : undefined;
}

function Page({
  label,
  piece,
  rune,
}: {
  label: string;
  piece?: ItemView;
  rune?: string;
}) {
  return (
    <div className="codex-page" data-rarity={piece?.gear?.rarity ?? "common"}>
      <small>{label}</small>
      {piece ? (
        <>
          <Relic
            hero={piece.gear?.set.id ?? piece.allowedClasses[0]}
            item={piece}
          />
          <b>{piece.name}</b>
          <span>
            {piece.gear?.cursed && <CurseSeal />}
            {rarityName(piece.gear)}
          </span>
          {piece.id === rune && <span>✦ Runa del herrero</span>}
        </>
      ) : (
        <span>Sin equipar</span>
      )}
    </div>
  );
}

export function GearComparison({
  equipment,
  items,
  item,
  rune,
  removing = false,
}: Props) {
  if (!item.slot) return null;
  const previousId = equipment[item.slot];
  const old = previousId ? items[previousId] : undefined;
  const next = removing ? undefined : item;
  // Cada clase tiene un único conjunto compatible.
  const gear = next?.gear ?? old?.gear;
  const before = gear ? equippedCount(equipment, items, gear) : 0;
  const after = before - Number(!!old?.gear) + Number(!!next?.gear);
  const set = gear?.set;
  const current = bonuses(old, before, set, rune);
  const future = bonuses(next, after, set, rune);
  const changed = (Object.keys(current) as (keyof typeof current)[]).filter(
    (stat) => future[stat] !== current[stat],
  );
  const lose = powerOf(old),
    gain = powerOf(next);
  return (
    <section className="gear-codex" aria-label="Comparación de equipo">
      <div className="codex-spread">
        <Page label="Equipado" piece={old} rune={rune} />
        <Page
          label={removing ? "Al retirar" : "En la mano"}
          piece={next}
          rune={rune}
        />
      </div>
      <div className="gear-delta">
        <strong>
          {removing ? "Al retirar" : "Al equipar"} · Aporte del equipo
        </strong>
        {changed.length === 0 && <span>Sin cambios de atributos.</span>}
        {changed.map((stat) => {
          const value = future[stat] - current[stat];
          return (
            <span data-stat={stat} data-gain={value > 0} key={stat}>
              <b>
                {value > 0 ? "▲ +" : "▼ −"}
                {Math.abs(value)}
              </b>{" "}
              {attributes[stat]}
            </span>
          );
        })}
      </div>
      {next?.gear?.cursed && (
        <div className="curse-cost">
          <CurseSeal /> Maldición · +3 de daño, −2 de armadura y −2 de
          resistencia mágica. Ya incluido arriba. Las defensas no bajan de cero.
        </div>
      )}
      {lose !== gain && lose && <div data-gain="false">Perdés {lose}</div>}
      {lose !== gain && gain && <div data-gain="true">Ganás {gain}</div>}
      {set && (
        <>
          <div className="gear-chain">
            {set.name} · {before === after ? "Conservás" : before + " →"}{" "}
            {after}/6
          </div>
          {([2, 4, 6] as const).map(
            (n) =>
              before >= n !== after >= n && (
                <div className="gear-threshold" data-gain={after >= n} key={n}>
                  {after >= n ? "Activás" : "Perdés"} el bono de {n} piezas ·{" "}
                  {setBonus(set, n)}
                </div>
              ),
          )}
        </>
      )}
    </section>
  );
}
