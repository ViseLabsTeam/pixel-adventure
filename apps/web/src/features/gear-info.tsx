import { useRef } from "react";
import { Gift, Gem, Check } from "lucide-react";
import type { GameView, ItemView, PlayerView } from "@umbral/protocol";
import "./gear-info.css";

type Gear = NonNullable<ItemView["gear"]>;
type Items = GameView["items"];
type Equipment = PlayerView["equipment"];
const rarities = {
  common: "Común",
  rare: "Rara",
  epic: "Épica",
  legendary: "Legendaria",
};
export const attributes = {
  accuracy: "Precisión",
  agility: "Agilidad",
  dodge: "Esquive",
  defense: "Defensa física",
  resistance: "Resistencia mágica",
  physicalDamage: "Daño físico",
  magicDamage: "Daño mágico",
};

export function rarityName(gear?: Gear) {
  if (gear?.cursed) return "Legendaria maldita";
  return rarities[gear?.rarity ?? "common"];
}

export const relicPowers = {
  accuracy:
    "Primer filo · +4 de daño a blancos con más de la mitad de su vida.",
  agility: "Eco veloz · Si tu especial hace daño, recuperás 50 de recurso.",
  dodge:
    "Sed de luna · Si hacés daño con un ataque, recuperás hasta 4 PV una vez.",
};

export function setBonus(set: Gear["set"], required: 2 | 4 | 6) {
  if (required === 6) return "Si la ulti hace daño, recuperás 50 de recurso.";
  const bonus = required === 2 ? set.two : set.four;
  return `+${bonus.value} ${attributes[bonus.stat]}`;
}

export function equippedCount(equipment: Equipment, items: Items, gear: Gear) {
  return Object.values(equipment).filter((id) => {
    return id && items[id]?.gear?.set.id === gear.set.id;
  }).length;
}

export function chestButtons(game: Pick<GameView, "chests" | "items">) {
  return game.chests
    .filter((chest) => !chest.opened || chest.lootId)
    .map((chest) => ({
      ...chest,
      name:
        chest.opened && chest.lootId
          ? (game.items[chest.lootId]?.name ?? "botín del cofre")
          : "Cofre sellado",
    }));
}

export function GearDetails({
  item,
  equipment,
  items,
}: {
  item: ItemView | NonNullable<PlayerView["gearReward"]>;
  equipment: Equipment;
  items: Items;
}) {
  const { gear } = item;
  const count = gear ? equippedCount(equipment, items, gear) : 0;
  return (
    <div className="gear-details" data-rarity={gear?.rarity ?? "common"}>
      <strong>
        <Gem size={15} aria-hidden />
        {rarityName(gear)}
      </strong>
      {(
        ["defense", "resistance", "physicalDamage", "magicDamage"] as const
      ).map((stat) =>
        item[stat] ? (
          <div key={stat}>
            {attributes[stat]} <b>+{item[stat]}</b>
          </div>
        ) : null,
      )}
      {gear && (
        <>
          <div>
            {attributes[gear.affix.stat]} <b>+{gear.affix.value}</b>
          </div>
          {gear.cursed && (
            <p className="curse-cost">
              Maldita · +3 de daño, −2 de armadura y −2 de resistencia mágica
              mientras esté equipada.
            </p>
          )}
          {gear.rarity === "legendary" &&
            (!("slot" in item) || item.slot === "weapon") && (
              <p className="legend-power">{relicPowers[gear.affix.stat]}</p>
            )}
          <section>
            <h3>
              {gear.set.name} · {count}/6 equipadas
            </h3>
            {([2, 4, 6] as const).map((required) => (
              <div key={required} data-active={count >= required}>
                {count >= required && <Check aria-label="Activo" size={14} />}
                {required} piezas · {setBonus(gear.set, required)}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

export function GearReward({
  reward,
  player,
  items,
  enabled,
  claim,
}: {
  reward: NonNullable<PlayerView["gearReward"]>;
  player: Pick<PlayerView, "equipment" | "inventory">;
  items: Items;
  enabled: boolean;
  claim: (level: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const full = !player.inventory.includes(null);
  return (
    <>
      <button
        type="button"
        className="gear-reward"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Gift size={15} aria-hidden /> Recompensa · Nv. {reward.level}
      </button>
      <dialog
        className="inventory-dialog gear-dialog"
        ref={dialog}
        aria-labelledby="reward-title"
      >
        <span className="eyebrow">RECOMPENSA · NIVEL {reward.level}</span>
        <h2 id="reward-title">{reward.name}</h2>
        <GearDetails item={reward} equipment={player.equipment} items={items} />
        <p>
          Desde el nivel 2 ganás una pieza por nivel. Las recibís en orden sin
          gastar tu acción.
        </p>
        <p className="inventory-dialog-cost" role="status">
          {full
            ? "Bolsa llena. Liberá un espacio. Tu recompensa queda guardada."
            : enabled
              ? "Se guardará en el primer espacio libre de tu bolsa."
              : "Podés reclamarla en tu turno, con vida y sin ataques pendientes."}
        </p>
        <div className="inventory-dialog-buttons">
          <button
            type="button"
            className="button"
            onClick={() => dialog.current?.close()}
          >
            Cerrar
          </button>
          <button
            type="button"
            className="button gold"
            disabled={!enabled || full}
            onClick={() => {
              if (!enabled || full) return;
              dialog.current?.close();
              claim(reward.level);
            }}
          >
            Reclamar nivel {reward.level}
          </button>
        </div>
      </dialog>
    </>
  );
}
