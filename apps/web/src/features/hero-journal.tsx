import {
  Backpack,
  Coins,
  FlaskConical,
  Gem,
  Shield,
  Swords,
  Sparkles,
  Star,
} from "lucide-react";
import { abilities, classes, equipmentSlots, resources } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import { combatBadges } from "../ui/combat-effects";
import { columns } from "./expedition-results";
import {
  GearReward,
  equippedCount,
  rarityName,
  setBonus,
  relicPowers,
} from "./gear-info";
import type { InventorySelection } from "./inventory-dialog";
import { LivePassive, passives } from "./passive-guide";
import { perceivedEnemies } from "./perceived-enemies";
import { experience, talentOptions } from "./talent-menu";
import { Relic, CurseSeal } from "./relic";
import { EquippedCharm } from "./secret-room";
import "./hero-journal.css";

type Hero = { game: GameView; player: PlayerView };
type Slot = keyof PlayerView["equipment"];
type Inventory = Hero & {
  enabled: boolean;
  onSelect: (selection: InventorySelection) => void;
  claim: (level: number) => void;
};
const slots = Object.keys(equipmentSlots) as (keyof typeof equipmentSlots)[];
const labels = { ...equipmentSlots, gloves: "Guantes", pants: "Piernas" };

function Purse({ coins = 0 }: { coins?: number }) {
  return (
    <span className="hero-purse">
      <Coins size={16} aria-hidden />
      {coins} {coins === 1 ? "moneda" : "monedas"}
    </span>
  );
}

function damage(player: PlayerView) {
  const base = classes[player.classId].demoDamage;
  return {
    physical: player.stats.physicalDamage ?? base.physical,
    magic: player.stats.magicDamage ?? base.magic,
  };
}

export function HeroInventory({
  game,
  player,
  onSelect,
  claim,
  enabled,
}: Inventory) {
  const { classId, inventory, equipment, potions, stats, gearReward } = player;
  const hero = classes[classId];
  const magic = stats.damageType === "magic";
  const worn = Object.values(equipment).filter(Boolean);
  const extended = !!game.dungeon || !!equipment.gloves || !!equipment.pants;
  function cell(
    id: string | null,
    index: number,
    origin: "bag" | "potion" | Slot,
  ) {
    const item = id ? game.items[id] : undefined;
    const carried = origin === "bag" || origin === "potion";
    const style = carried
      ? origin + "-slot"
      : "equipment-slot equipment-slot-" + origin;
    const slot = carried
      ? null
      : origin === "weapon" && classId === "paladin"
        ? "Escudo"
        : labels[origin];
    const name = item?.name ?? (carried ? "Vacío" : "Sin equipar");
    const runed = !!item && item.id === player.rune;
    const rarity = item && item.slot ? rarityName(item.gear) : "";
    const title = [slot, name, rarity, runed && "Runa del herrero"]
      .filter(Boolean)
      .join(" · ");
    return (
      <button
        key={carried ? index : origin}
        type="button"
        className={"relic-slot " + style + (item ? " filled" : "")}
        aria-haspopup="dialog"
        aria-label={title}
        title={title}
        data-rarity={item && (item.gear?.rarity ?? "common")}
        data-cursed={item?.gear?.cursed}
        disabled={!item}
        onClick={() => {
          if (!item) return;
          const source = carried
            ? { origin }
            : { origin: "equipment" as const, slot: origin };
          onSelect({ ...source, itemId: item.id, revision: game.revision });
        }}
      >
        {slot && <small>{slot}</small>}
        {item ? (
          <Relic hero={classId} item={item} />
        ) : (
          <i aria-hidden>
            {origin === "potion" ? <FlaskConical size={17} /> : "◇"}
          </i>
        )}
        <strong>
          {origin === "potion" && item
            ? item.definitionId === "tonic"
              ? "Furia"
              : item.definitionId === "cleanse"
                ? "Purificar"
                : "Curación"
            : name}
        </strong>
        {origin === "bag" && rarity && (
          <small>{item?.gear?.cursed ? "Maldita" : rarity}</small>
        )}
        {runed && <Gem size={14} aria-hidden className="rune-sign" />}
        {item?.gear?.cursed && <CurseSeal />}
      </button>
    );
  }
  return (
    <section className="hero-pack inventory">
      <header>
        <h2>
          <Backpack size={18} aria-hidden /> Bolsa{" "}
          <small>
            {inventory.filter(Boolean).length}/{inventory.length}
          </small>
        </h2>
        {gearReward && (
          <GearReward
            key={gearReward.level}
            reward={gearReward}
            player={player}
            items={game.items}
            enabled={enabled}
            claim={claim}
          />
        )}
        <Purse coins={player.coins} />
      </header>
      <div className="bag-grid">
        {inventory.map((id, i) => cell(id, i, "bag"))}
      </div>
      <header>
        <h2>
          <Shield size={17} aria-hidden /> Equipo{" "}
          <small>
            {worn.length}/{extended ? 6 : 4}
          </small>
        </h2>
        <span>Tocá una pieza para ver sus bonos</span>
      </header>
      <div className="equipment-stage">
        <div className="equipment-grid">
          {slots.map((slot) => cell(equipment[slot], 0, slot))}
          {extended && cell(equipment.gloves, 0, "gloves")}
          {extended && cell(equipment.pants, 0, "pants")}
          <div className="inventory-portrait">
            <small>Nv. {player.progress?.level ?? 1}</small>
            <img src={hero.idlePortrait} alt="" />
            <strong>{hero.name}</strong>
          </div>
        </div>
      </div>
      <div className="kit-stats">
        <div className="kit-score">
          {magic ? (
            <Sparkles size={17} aria-hidden />
          ) : (
            <Swords size={17} aria-hidden />
          )}
          <b>{damage(player)[stats.damageType]}</b>
          Daño {magic ? "mágico" : "físico"}
        </div>
        <div className="kit-score">
          <Shield size={17} aria-hidden />
          <b>
            {stats.defense} / {stats.resistance}
          </b>
          Armadura / Res. mágica
        </div>
      </div>
      <header>
        <h2>
          <FlaskConical size={16} aria-hidden /> Pociones{" "}
          <small>
            {potions.filter(Boolean).length}/{potions.length}
          </small>
        </h2>
      </header>
      <div className="belt">
        {potions.map((id, i) => cell(id, i, "potion"))}
      </div>
    </section>
  );
}

const boons = {
  bite: "Mordida del mimético · Entraste con el 75% de vida.",
  fury: "Pacto del altar · +4 de daño.",
  might: "Bendición · +2 de daño.",
  ward: "Descanso · +2 de armadura y resistencia mágica.",
  grace: "Bendición · +2 de esquive.",
};

function HeroEffects({ game, player }: Hero) {
  const rune = player.rune && game.items[player.rune];
  const effects = combatBadges(player).map((b) => b.description);
  if (player.boon) effects.push(boons[player.boon]);
  if (game.dungeon?.bloodPact)
    effects.push("Altar de sangre · +3 de daño durante esta fase.");
  const cursed = Object.values(player.equipment).filter(
    (id) => id && game.items[id].gear?.cursed,
  ).length;
  if (cursed)
    effects.push(
      "Maldición · +" +
        3 * cursed +
        " de daño, −" +
        2 * cursed +
        " a ambas defensas.",
    );
  if (player.tonic) effects.push("Tónico de furia · +3 de daño.");
  if (rune)
    effects.push(
      "Runa en " +
        rune.name +
        " · " +
        (!Object.values(player.equipment).includes(rune.id)
          ? "En la bolsa, sin efecto."
          : rune.slot === "weapon"
            ? "+2 de daño."
            : "+2 de armadura y resistencia mágica."),
    );
  const set = Object.values(player.equipment).find(
    (id) => id && game.items[id]?.gear?.set.id === player.classId,
  );
  const gear = set && game.items[set].gear;
  if (gear) {
    const count = equippedCount(player.equipment, game.items, gear);
    effects.push(gear.set.name + " · " + count + "/6 piezas equipadas.");
    for (const n of [2, 4, 6] as const)
      if (count >= n) effects.push(`✦ ${n} piezas · ${setBonus(gear.set, n)}`);
  }
  const weapon =
    player.equipment.weapon && game.items[player.equipment.weapon]?.gear;
  if (weapon && weapon.rarity === "legendary")
    effects.push(relicPowers[weapon.affix.stat]);
  return (
    <section>
      <h3>Estados y bonificaciones</h3>
      {effects.length ? (
        effects.map((e) => <p key={e}>{e}</p>)
      ) : (
        <p>Sin efectos activos.</p>
      )}
    </section>
  );
}

const techniques = {
  paladin: [
    "Provoca al enemigo durante una fase.",
    "+75% de armadura y resistencia mágica para vos y +25% para aliados a un paso hasta tu próximo turno.",
    "Golpea las ocho casillas vecinas, sin dañar aliados.",
  ],
  warrior: [
    "Ataca cuerpo a cuerpo.",
    "Rompe el 40% de la armadura durante dos fases.",
    "Abre una fisura en línea recta de hasta cinco casillas y deja fuego durante dos fases.",
  ],
  mage: [
    "Lanza fuego. Puede activar Combustión o Choque térmico según el estado del blanco.",
    "Congela al blanco y ralentiza a los enemigos vecinos. Puede activar Choque térmico.",
    "Salta entre hasta cuatro enemigos y los aturde.",
  ],
  archer: [
    "Dispara a un blanco a distancia.",
    "Dispara tres veces y marca al blanco por dos fases.",
    "Atraviesa enemigos hasta seis casillas, ignora la mitad de la armadura y causa sangrado.",
  ],
  druid: [
    "Si hacés daño, activás Brote vital.",
    "Las raíces impiden el movimiento durante una fase.",
    "Daña al blanco y cura a los héroes vivos del tablero.",
  ],
  bard: [
    "Si hacés daño, activás Compás compartido.",
    "Al causar daño, recargás el recurso de tus compañeros.",
    "Aturde al blanco y a los enemigos vecinos que reciban daño.",
  ],
  necromancer: [
    "Lanza un dardo mágico a un rival a dos casillas o menos.",
    "Golpea a un rival y alza al caído disponible más cercano al blanco durante tres rondas.",
    "Golpea en cruz y alza a todos los caídos disponibles por una ronda.",
  ],
};
export function HeroSheet({ game, player }: Hero) {
  const { classId, stats, battleStats } = player;
  const hero = classes[classId],
    resource = resources[classId],
    passive = passives[classId];
  const progress = player.progress ?? {
    level: 1,
    xp: 0,
    points: 0,
    talents: [],
  };
  const learned = talentOptions(classId, progress)
    .flatMap((b) => b.nodes)
    .filter((n) => n.learned);
  const power = damage(player);
  const attributes = [
    ["Daño físico", power.physical],
    ["Daño mágico", power.magic],
    ["Armadura", stats.defense],
    ["Res. mágica", stats.resistance],
    ["Precisión", stats.accuracy],
    ["Esquive", stats.dodge],
    ["Agilidad", stats.agility],
    ["Alcance", stats.range],
  ] as const;
  return (
    <article className="hero-sheet">
      <header>
        <img src={hero.idlePortrait} alt="" />
        <div>
          <div className="sheet-class">
            {hero.name} · Nv. {progress.level}
            <Purse coins={player.coins} />
          </div>
          <h2>{player.name}</h2>
          <p>{hero.title}</p>
          <label>
            Vida{" "}
            <b>
              {player.hp}/{stats.maxHp}
            </b>
            <progress max={stats.maxHp} value={player.hp} />
          </label>
          <label>
            {resource.name} <b>{player.resource}/300</b>
            <progress
              max={300}
              value={player.resource}
              style={{ color: resource.color }}
            />
          </label>
          <label>
            Experiencia <b>{experience(progress).text}</b>
            <progress max={100} value={experience(progress).percent} />
          </label>
        </div>
      </header>
      <section>
        <h3>
          Atributos{" "}
          <small>
            Daño {stats.damageType === "magic" ? "mágico" : "físico"} ×
            {stats.damageMultiplier ?? 1}
          </small>
        </h3>
        <dl>
          {attributes.map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <HeroEffects game={game} player={player} />
      {player.charm && <EquippedCharm kind={player.charm.kind} />}
      <section>
        <h3>
          <passive.Icon size={16} aria-hidden />
          {passive.name}
          <small>Pasiva</small>
        </h3>
        <div className="live-passive">
          <LivePassive
            player={player}
            players={game.players}
            enemies={perceivedEnemies(player, game.enemies)}
          />
        </div>
        <p>
          {passive.trigger} {passive.effect}
        </p>
      </section>
      <section>
        <h3>
          Habilidades <small>Costo en {resource.name}</small>
        </h3>
        {[
          hero.attack,
          abilities[classId].special,
          abilities[classId].ultimate,
        ].map((name, i) => (
          <div key={name} className="hero-skill">
            <h4>
              {name}
              <small>{["Básico · 0", "Especial · 100", "Ulti · 300"][i]}</small>
            </h4>
            <p>
              {techniques[classId][i]}
              {game.dungeon?.balance === 2 &&
                classId === "druid" &&
                i === 1 &&
                " Si causás daño, curás hasta 6 PV a quien más vida le falte, incluida vos."}
            </p>
          </div>
        ))}
      </section>
      <section>
        <h3>
          <Star size={15} aria-hidden />
          Talentos{" "}
          <small>
            {progress.points === 1
              ? "1 punto disponible"
              : progress.points + " puntos disponibles"}
          </small>
        </h3>
        {learned.length ? (
          learned.map((node) => (
            <p key={node.id}>
              <b>
                {node.specialization && "✦ Especialización · "}
                {node.name}
              </b>{" "}
              · {node.description}
            </p>
          ))
        ) : (
          <p>
            {game.dungeon
              ? "Elegí tus talentos en la sala del tesoro."
              : "Elegí tus talentos desde Nivel en tu turno."}
          </p>
        )}
      </section>
      {battleStats && (
        <section>
          <h3>Expedición</h3>
          <dl>
            {columns.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{battleStats[key] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}
